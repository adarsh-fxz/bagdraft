//! Ending a room: stop the crank and commit on the rollup, then pay out on Solana.

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};
use ephemeral_rollups_sdk::access_control::structs::PERMISSION_SEED;
use ephemeral_rollups_sdk::anchor::commit;
use ephemeral_rollups_sdk::consts::PERMISSION_PROGRAM_ID;
use ephemeral_rollups_sdk::crank::hydra::ephemeral as hydra_cpi;
use ephemeral_rollups_sdk::ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder};

use crate::constants::{CONFIG_SEED, HYDRA_MAGIC_VAULT_ID, ROOM_SEED, SEALS_SEED, VAULT_SEED};
use crate::error::BagdraftError;
use crate::logic;
use crate::seals::PermissionAccounts;
use crate::state::{Config, Room, RoomState, Seals};

/// Rollup. Cancels the crank (refunding its rent to the room), closes the seals'
/// permission, and commits and undelegates the room and its seals, so `settle` can run
/// on Solana. Anyone may call it.
pub fn finalize(ctx: Context<Finalize>) -> Result<()> {
    let room = &ctx.accounts.room;
    require!(room.state == RoomState::Ended, BagdraftError::WrongState);

    // A crank that ran out of iterations is already closed.
    let crank = ctx.accounts.crank.to_account_info();
    if crank.lamports() > 0 && !crank.data_is_empty() {
        let id_bytes = room.id.to_le_bytes();
        let room_seeds: &[&[u8]] = &[ROOM_SEED, &id_bytes, &[room.bump]];
        let room_info = room.to_account_info();
        hydra_cpi::cancel(
            &room_info,
            &crank,
            &room_info,
            &ctx.accounts.magic_vault.to_account_info(),
            &ctx.accounts.magic_program.to_account_info(),
            &[room_seeds],
        )?;
    }

    PermissionAccounts {
        seals: &ctx.accounts.seals.to_account_info(),
        room: room.key(),
        seals_bump: ctx.accounts.seals.bump,
        permission: &ctx.accounts.permission.to_account_info(),
        permission_program: &ctx.accounts.permission_program.to_account_info(),
        magic_vault: &ctx.accounts.magic_vault.to_account_info(),
        magic_program: &ctx.accounts.magic_program.to_account_info(),
    }
    .unseal()?;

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

/// Solana. Pays the winner and runner-up from the room vault; the house vault takes the
/// rest, including the shares of bot seats. Anyone may call it once the room is back.
pub fn settle(ctx: Context<Settle>) -> Result<()> {
    let room = &ctx.accounts.room;
    require!(room.state == RoomState::Ended, BagdraftError::WrongState);

    let (winner_share, runner_up_share, mut house_share) =
        logic::payouts(ctx.accounts.vault.amount).ok_or(BagdraftError::Overflow)?;

    for (seat, share, destination) in [
        (room.winner, winner_share, &ctx.accounts.winner_token),
        (
            room.runner_up,
            runner_up_share,
            &ctx.accounts.runner_up_token,
        ),
    ] {
        let seat = seat as usize;
        if room.is_bot(seat) {
            require!(destination.is_none(), BagdraftError::WrongPayoutAccount);
            house_share = house_share
                .checked_add(share)
                .ok_or(BagdraftError::Overflow)?;
        } else {
            let destination = destination
                .as_ref()
                .ok_or(BagdraftError::WrongPayoutAccount)?;
            require_keys_eq!(
                destination.owner,
                room.seats[seat],
                BagdraftError::WrongPayoutAccount
            );
            require_keys_eq!(
                destination.mint,
                ctx.accounts.vault.mint,
                BagdraftError::WrongPayoutAccount
            );
            pay_out(&ctx.accounts, destination.to_account_info(), share)?;
        }
    }
    pay_out(
        &ctx.accounts,
        ctx.accounts.house_vault.to_account_info(),
        house_share,
    )?;

    ctx.accounts.room.state = RoomState::Settled;
    Ok(())
}

/// Transfers `amount` from the room vault, signed by the room PDA.
fn pay_out<'info>(accounts: &Settle<'info>, to: AccountInfo<'info>, amount: u64) -> Result<()> {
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
pub struct Finalize<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[account(mut, seeds = [SEALS_SEED, room.key().as_ref()], bump = seals.bump)]
    pub seals: Account<'info, Seals>,
    /// CHECK: The seals' ER-local permission, closed in the handler.
    #[account(
        mut,
        seeds = [PERMISSION_SEED, seals.key().as_ref()],
        bump,
        seeds::program = PERMISSION_PROGRAM_ID,
    )]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: MagicBlock's permission program.
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: The room's Hydra crank.
    #[account(mut, address = room.crank @ BagdraftError::WrongCrank)]
    pub crank: UncheckedAccount<'info>,
    /// CHECK: Vault that collects rent for Magic accounts.
    #[account(mut, address = HYDRA_MAGIC_VAULT_ID)]
    pub magic_vault: UncheckedAccount<'info>,
    /// CHECK: Hydra's ephemeral program, invoked by CPI.
    #[account(address = hydra_api::ephemeral::ID)]
    pub hydra_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = house_vault)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[account(mut, seeds = [VAULT_SEED, room.key().as_ref()], bump = room.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub house_vault: Account<'info, TokenAccount>,
    /// The winner's token account; omitted when the winner is a bot.
    #[account(mut)]
    pub winner_token: Option<Account<'info, TokenAccount>>,
    /// The runner-up's token account; omitted when the runner-up is a bot.
    #[account(mut)]
    pub runner_up_token: Option<Account<'info, TokenAccount>>,
    pub token_program: Program<'info, Token>,
}
