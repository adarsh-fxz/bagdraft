//! Calling off a room that cannot finish: before it fills, or when its deal never lands.

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};
use ephemeral_rollups_sdk::anchor::commit;
use ephemeral_rollups_sdk::ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder};

use crate::constants::{
    ABANDON_SECONDS, ABORT_DEAL_SECONDS, CONFIG_SEED, ROOM_SEED, SEALS_SEED, VAULT_SEED,
};
use crate::error::BagdraftError;
use crate::state::{Config, Room, RoomState, Seals};

/// Rollup. Cancels a room whose VRF deal has been pending too long and returns it and its
/// seals to Solana for refunds. Anyone may call it. The seals have no permission yet,
/// because the permission is created only once the deal lands.
pub fn abort_room(ctx: Context<AbortRoom>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let room = &mut ctx.accounts.room;
    require!(room.state == RoomState::Dealing, BagdraftError::WrongState);
    require!(
        now - room.deal_requested_at >= ABORT_DEAL_SECONDS,
        BagdraftError::AbortTooEarly
    );
    room.state = RoomState::Cancelled;

    MagicIntentBundleBuilder::new(
        ctx.accounts.payer.to_account_info(),
        ctx.accounts.magic_context.to_account_info(),
        ctx.accounts.magic_program.to_account_info(),
    )
    .commit_and_undelegate(&[
        ctx.accounts.room.to_account_info(),
        ctx.accounts.seals.to_account_info(),
    ])
    .build_and_invoke()?;
    Ok(())
}

/// Solana. Returns every buy-in: humans to their token accounts, bots to the house.
/// An open room can be cancelled by its host at any time, or by anyone once it has sat
/// unfilled for `ABANDON_SECONDS` past the fill window. An aborted room can be refunded
/// by anyone. Remaining accounts: the token account of each human seat, in seat order.
pub fn refund<'info>(ctx: Context<'info, Refund<'info>>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let caller = ctx.accounts.caller.key();
    let room = &mut ctx.accounts.room;
    match room.state {
        RoomState::Open => require!(
            caller == room.creator || now >= room.fill_deadline + ABANDON_SECONDS,
            BagdraftError::CancelTooEarly
        ),
        RoomState::Cancelled => {}
        _ => return err!(BagdraftError::WrongState),
    }
    room.state = RoomState::Cancelled;

    let room = &ctx.accounts.room;
    let mut destinations = ctx.remaining_accounts.iter();
    let mut house_share = 0u64;
    for seat in 0..room.seat_count as usize {
        if room.is_bot(seat) {
            house_share = house_share
                .checked_add(room.buy_in)
                .ok_or(BagdraftError::Overflow)?;
            continue;
        }
        let destination = destinations
            .next()
            .ok_or(BagdraftError::WrongPayoutAccount)?;
        let account = TokenAccount::try_deserialize(&mut &destination.try_borrow_data()?[..])?;
        require_keys_eq!(
            account.owner,
            room.seats[seat],
            BagdraftError::WrongPayoutAccount
        );
        require_keys_eq!(
            account.mint,
            ctx.accounts.vault.mint,
            BagdraftError::WrongPayoutAccount
        );
        pay_out(&ctx.accounts, destination.clone(), room.buy_in)?;
    }
    pay_out(
        &ctx.accounts,
        ctx.accounts.house_vault.to_account_info(),
        house_share,
    )
}

/// Transfers `amount` from the room vault, signed by the room PDA.
fn pay_out<'info>(accounts: &Refund<'info>, to: AccountInfo<'info>, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let id_bytes = accounts.room.id.to_le_bytes();
    let room_seeds: &[&[u8]] = &[ROOM_SEED, &id_bytes, &[accounts.room.bump]];
    token::transfer(
        CpiContext::new_with_signer(
            accounts.token_program.key(),
            Transfer {
                from: accounts.vault.to_account_info(),
                to,
                authority: accounts.room.to_account_info(),
            },
            &[room_seeds],
        ),
        amount,
    )
}

#[commit]
#[derive(Accounts)]
pub struct AbortRoom<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[account(mut, seeds = [SEALS_SEED, room.key().as_ref()], bump = seals.bump)]
    pub seals: Account<'info, Seals>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    pub caller: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = house_vault)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[account(mut, seeds = [VAULT_SEED, room.key().as_ref()], bump = room.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub house_vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}
