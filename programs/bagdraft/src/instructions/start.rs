//! Base layer: lock a full room and delegate it to the Ephemeral Rollup.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{self, Transfer};
use ephemeral_rollups_sdk::anchor::delegate;
use ephemeral_rollups_sdk::cpi::DelegateConfig;

use crate::constants::{ROOM_SEED, SEALS_SEED, SEATS};
use crate::crank::crank_rent;
use crate::error::BagdraftError;
use crate::state::{Room, RoomState};

/// Marks a full room as starting, funds the room for its crank's rent on the rollup,
/// and delegates the room and its seals. The first remaining account, if any, pins the
/// rollup validator; sealed captains need a TEE validator.
pub fn start_room(ctx: Context<StartRoom>, room_id: u64) -> Result<()> {
    let room_info = ctx.accounts.room.to_account_info();
    require_keys_eq!(*room_info.owner, crate::ID, BagdraftError::WrongState);

    let mut room = Room::try_deserialize(&mut &room_info.try_borrow_data()?[..])?;
    require!(room.state == RoomState::Open, BagdraftError::WrongState);
    require!(
        room.seat_count as usize == SEATS,
        BagdraftError::RoomNotFull
    );
    room.state = RoomState::Starting;
    room.try_serialize(&mut &mut room_info.try_borrow_mut_data()?[..])?;

    // The delegated room sponsors its Hydra crank, so it carries that rent with it.
    let needed = Rent::get()?.minimum_balance(room_info.data_len()) + crank_rent();
    let missing = needed.saturating_sub(room_info.lamports());
    if missing > 0 {
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.payer.to_account_info(),
                    to: room_info,
                },
            ),
            missing,
        )?;
    }

    let validator = ctx.remaining_accounts.first().map(|account| account.key());
    let room_key = ctx.accounts.room.key();
    ctx.accounts.delegate_room(
        &ctx.accounts.payer,
        &[ROOM_SEED, &room_id.to_le_bytes()],
        DelegateConfig {
            validator,
            ..Default::default()
        },
    )?;
    ctx.accounts.delegate_seals(
        &ctx.accounts.payer,
        &[SEALS_SEED, room_key.as_ref()],
        DelegateConfig {
            validator,
            ..Default::default()
        },
    )?;
    Ok(())
}

#[delegate]
#[derive(Accounts)]
#[instruction(room_id: u64)]
pub struct StartRoom<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: The room PDA; deserialized and checked in the handler before delegation.
    #[account(mut, del, seeds = [ROOM_SEED, &room_id.to_le_bytes()], bump)]
    pub room: UncheckedAccount<'info>,
    /// CHECK: The room's seals PDA, created with the room.
    #[account(mut, del, seeds = [SEALS_SEED, room.key().as_ref()], bump)]
    pub seals: UncheckedAccount<'info>,
}
