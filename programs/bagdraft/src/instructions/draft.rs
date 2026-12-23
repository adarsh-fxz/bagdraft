//! Ephemeral Rollup: the VRF deal, the crank, picks and the clock.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::SysvarId;
use anchor_lang::Discriminator;
use ephemeral_rollups_sdk::access_control::structs::PERMISSION_SEED;
use ephemeral_rollups_sdk::anchor::{vrf, vrf_callback};
use ephemeral_rollups_sdk::consts::PERMISSION_PROGRAM_ID;
use ephemeral_rollups_sdk::crank::hydra::{
    ephemeral as hydra_cpi, find_ephemeral_crank_pda, require_hydra_crank, CreateArgs,
};
use ephemeral_rollups_sdk::vrf::consts::{program_identity_pubkey, DEFAULT_EPHEMERAL_QUEUE};
use ephemeral_rollups_sdk::vrf::instructions::{
    create_request_randomness_ix_const, RequestRandomnessParams,
};
use ephemeral_rollups_sdk::vrf::types::SerializableAccountMeta;
use hydra_api::instruction::ScheduledIx;
use session_keys::{Session, SessionTokenV2};
use solana_sha256_hasher::hashv;

use crate::catalog::CATALOG;
use crate::constants::{
    CAPTAIN_LOCK_SECONDS, CRANK_GRACE_SECONDS, CRANK_SEED, DEAL_RETRY_SECONDS, EMPTY,
    HYDRA_MAGIC_PROGRAM_ID, HYDRA_MAGIC_VAULT_ID, MAX_TICKS_PER_SECOND, PACK_SIZE, ROOM_SEED,
    SEALS_SEED,
};
use crate::crank::{tick_data, tick_metas};
use crate::error::BagdraftError;
use crate::logic;
use crate::oracle::read_price;
use crate::seals::PermissionAccounts;
use crate::state::{Room, RoomState, Seals};

/// The program's VRF requester identity, derived at compile time.
const VRF_PROGRAM_IDENTITY: Pubkey = program_identity_pubkey(&crate::ID);

/// Requests the VRF that deals the pack and the pick order. Anyone may call it; a
/// pending request can be retried after `DEAL_RETRY_SECONDS`, and only the first
/// callback to land is applied.
pub fn deal(ctx: Context<Deal>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let room = &mut ctx.accounts.room;
    match room.state {
        RoomState::Starting => {}
        RoomState::Dealing => require!(
            now >= room.deal_requested_at + DEAL_RETRY_SECONDS,
            BagdraftError::DealPending
        ),
        _ => return err!(BagdraftError::WrongState),
    }
    room.state = RoomState::Dealing;
    room.deal_requested_at = now;

    let room_key = room.key();
    let caller_seed = hashv(&[room_key.as_ref(), &now.to_le_bytes()]).to_bytes();
    let request = create_request_randomness_ix_const(
        RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: crate::ID,
            callback_discriminator: crate::instruction::CallbackDeal::DISCRIMINATOR.to_vec(),
            caller_seed,
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: room_key,
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        },
        VRF_PROGRAM_IDENTITY,
    );
    ctx.accounts
        .invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &request)?;
    Ok(())
}

/// VRF callback: deals the pack and the first-round order from the randomness.
pub fn callback_deal(ctx: Context<CallbackDeal>, randomness: [u8; 32]) -> Result<()> {
    let room = &mut ctx.accounts.room;
    require!(room.state == RoomState::Dealing, BagdraftError::WrongState);
    let (pack, order) = logic::deal(&randomness);
    room.randomness = randomness;
    room.pack = pack;
    room.order = order;
    room.picks = [EMPTY; PACK_SIZE];
    room.pick_no = 0;
    room.state = RoomState::Dealt;
    Ok(())
}

/// Seals the captains account behind a private TEE permission, creates the room's crank,
/// which calls `tick` until the match ends, and starts the clock on the first pick.
/// Anyone may call it once the deal has landed.
pub fn start_draft(ctx: Context<StartDraft>) -> Result<()> {
    let room = &ctx.accounts.room;
    require!(room.state == RoomState::Dealt, BagdraftError::WrongState);

    let room_key = room.key();
    let (expected_crank, _) = find_ephemeral_crank_pda(&room_key.to_bytes(), &CRANK_SEED);
    require_keys_eq!(
        ctx.accounts.crank.key(),
        Pubkey::new_from_array(expected_crank.to_bytes()),
        BagdraftError::WrongCrank
    );

    PermissionAccounts {
        seals: &ctx.accounts.seals.to_account_info(),
        room: room_key,
        seals_bump: ctx.accounts.seals.bump,
        permission: &ctx.accounts.permission.to_account_info(),
        permission_program: &ctx.accounts.permission_program.to_account_info(),
        magic_vault: &ctx.accounts.magic_vault.to_account_info(),
        magic_program: &ctx.accounts.magic_program.to_account_info(),
    }
    .seal()?;

    let lifetime_seconds = PACK_SIZE as u64 * u64::from(room.pick_seconds)
        + CAPTAIN_LOCK_SECONDS as u64
        + u64::from(room.match_seconds)
        + CRANK_GRACE_SECONDS;
    let interval_slots = u64::from(room.tick_interval_slots);
    let metas = tick_metas(&room_key, &ctx.accounts.seals.key(), &room.pack);
    let data = tick_data();
    let id_bytes = room.id.to_le_bytes();
    let room_seeds: &[&[u8]] = &[ROOM_SEED, &id_bytes, &[room.bump]];

    hydra_cpi::create(
        &room.to_account_info(),
        &ctx.accounts.crank.to_account_info(),
        &ctx.accounts.magic_vault.to_account_info(),
        &ctx.accounts.magic_program.to_account_info(),
        &CreateArgs {
            seed: CRANK_SEED,
            // The room is the cancel authority, so `finalize` can stop the crank itself.
            authority: room_key.to_bytes(),
            start_slot: Clock::get()?.slot + interval_slots,
            interval_slots,
            remaining: lifetime_seconds * MAX_TICKS_PER_SECOND,
            priority_tip: 0,
            cu_limit: 0,
            scheduled: &[ScheduledIx {
                program_id: crate::ID.to_bytes(),
                metas: &metas,
                data: &data,
            }],
        },
        &[room_seeds],
    )?;

    let room = &mut ctx.accounts.room;
    room.crank = ctx.accounts.crank.key();
    room.state = RoomState::Drafting;
    room.turn_started_at = Clock::get()?.unix_timestamp;
    Ok(())
}

/// A player's pick, signed by their wallet or by a session key they created.
pub fn pick(ctx: Context<MakePick>, slot: u8) -> Result<()> {
    let room = &mut ctx.accounts.room;
    require!(room.state == RoomState::Drafting, BagdraftError::WrongState);
    let pick_no = room.pick_no as usize;
    require!(pick_no < PACK_SIZE, BagdraftError::DraftOver);

    let seat = room
        .seat_of(&ctx.accounts.player.key())
        .ok_or(BagdraftError::NotYourTurn)?;
    require!(
        seat == logic::seat_for_pick(&room.order, pick_no),
        BagdraftError::NotYourTurn
    );
    require!(
        (slot as usize) < PACK_SIZE && !logic::is_taken(&room.picks, slot),
        BagdraftError::SlotUnavailable
    );

    apply_pick(room, slot, Clock::get()?.unix_timestamp);
    Ok(())
}

/// Seals one of the player's own picks as captain: its return counts twice. Allowed
/// during the draft and the lock window after it; the choice can change until the
/// opening bell and stays unreadable on the TEE until that bell reveals it.
pub fn seal_captain(ctx: Context<SealCaptain>, slot: u8) -> Result<()> {
    let room = &ctx.accounts.room;
    require!(room.state == RoomState::Drafting, BagdraftError::WrongState);
    let seat = room
        .seat_of(&ctx.accounts.player.key())
        .ok_or(BagdraftError::NotSeated)?;
    require!(
        logic::owns_slot(&room.order, &room.picks, seat, slot),
        BagdraftError::NotYourPick
    );
    ctx.accounts.seals.captains[seat] = slot;
    Ok(())
}

/// Crank only. Auto-picks for bots and timed-out players, rings the opening bell once
/// the draft is complete and the final bell when the match ends. The opening bell also
/// reveals the captains: nothing can change after it, so everyone may follow the real
/// scores. Feeds arrive as remaining accounts in pack order. A stale feed delays a bell
/// to the next tick.
pub fn tick(ctx: Context<Tick>) -> Result<()> {
    require_hydra_crank(
        &ctx.accounts.instructions_sysvar.to_account_info(),
        &ctx.accounts.room.crank,
        0,
    )?;
    let now = Clock::get()?.unix_timestamp;
    let feeds = ctx.remaining_accounts;
    let sealed = ctx.accounts.seals.captains;
    let room = &mut ctx.accounts.room;

    match room.state {
        RoomState::Drafting if (room.pick_no as usize) < PACK_SIZE => {
            let pick_no = room.pick_no as usize;
            let seat = logic::seat_for_pick(&room.order, pick_no);
            let allowance = if room.is_bot(seat) {
                room.bot_pick_seconds
            } else {
                room.pick_seconds
            };
            if now - room.turn_started_at >= i64::from(allowance) {
                let slot = logic::auto_pick(&room.order, &room.picks, pick_no, &room.randomness)
                    .ok_or(BagdraftError::DraftOver)?;
                apply_pick(room, slot, now);
            }
        }
        RoomState::Drafting if now - room.turn_started_at >= CAPTAIN_LOCK_SECONDS => {
            if let Some(prices) = snapshot(room, feeds, now) {
                room.captains = logic::resolve_captains(&room.order, &room.picks, &sealed);
                room.entry_prices = prices;
                room.live_at = now;
                room.ends_at = now + i64::from(room.match_seconds);
                room.state = RoomState::Live;
            }
        }
        RoomState::Live if now >= room.ends_at => {
            if let Some(prices) = snapshot(room, feeds, now) {
                let scores = logic::bag_scores(
                    &room.order,
                    &room.picks,
                    &room.captains,
                    &room.entry_prices,
                    &prices,
                )
                .ok_or(BagdraftError::Overflow)?;
                let (winner, runner_up) = logic::rank(&scores, &room.order);
                room.exit_prices = prices;
                room.scores = scores;
                room.winner = winner;
                room.runner_up = runner_up;
                room.state = RoomState::Ended;
            }
        }
        _ => {}
    }
    Ok(())
}

fn apply_pick(room: &mut Room, slot: u8, now: i64) {
    room.picks[room.pick_no as usize] = slot;
    room.pick_no += 1;
    room.turn_started_at = now;
}

/// Current price of every pack slot, or `None` (logged) if any feed fails validation.
fn snapshot(room: &Room, feeds: &[AccountInfo], now: i64) -> Option<[i64; PACK_SIZE]> {
    if feeds.len() < PACK_SIZE {
        msg!("tick: expected {} feeds, got {}", PACK_SIZE, feeds.len());
        return None;
    }
    let mut prices = [0i64; PACK_SIZE];
    for (slot, price) in prices.iter_mut().enumerate() {
        let token = &CATALOG[room.pack[slot] as usize];
        match read_price(&feeds[slot], &token.feed, now) {
            Ok(value) => *price = value,
            Err(error) => {
                msg!("tick: feed for slot {} rejected: {:?}", slot, error);
                return None;
            }
        }
    }
    Some(prices)
}

#[vrf]
#[derive(Accounts)]
pub struct Deal<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    /// CHECK: The delegated VRF queue on the rollup.
    #[account(mut, address = DEFAULT_EPHEMERAL_QUEUE)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct CallbackDeal<'info> {
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
}

#[derive(Accounts)]
pub struct StartDraft<'info> {
    pub payer: Signer<'info>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[account(mut, seeds = [SEALS_SEED, room.key().as_ref()], bump = seals.bump)]
    pub seals: Account<'info, Seals>,
    /// CHECK: The seals' ER-local permission, created in the handler.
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
    /// CHECK: Hydra crank PDA `["crank", room, CRANK_SEED]`, checked in the handler.
    #[account(mut)]
    pub crank: UncheckedAccount<'info>,
    /// CHECK: Vault that collects rent for Magic accounts.
    #[account(mut, address = HYDRA_MAGIC_VAULT_ID)]
    pub magic_vault: UncheckedAccount<'info>,
    /// CHECK: The Magic program Hydra creates ephemeral accounts through.
    #[account(address = HYDRA_MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: Hydra's ephemeral program, invoked by CPI.
    #[account(address = hydra_api::ephemeral::ID)]
    pub hydra_program: UncheckedAccount<'info>,
}

#[derive(Accounts, Session)]
pub struct MakePick<'info> {
    /// The player's wallet, or a session key the player created.
    pub signer: Signer<'info>,
    /// CHECK: The player the pick is for: the signer itself or the session's authority.
    pub player: UncheckedAccount<'info>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[session(signer = signer, authority = player.key())]
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts, Session)]
pub struct SealCaptain<'info> {
    /// The player's wallet, or a session key the player created.
    pub signer: Signer<'info>,
    /// CHECK: The player sealing a captain: the signer itself or the session's authority.
    pub player: UncheckedAccount<'info>,
    #[account(seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[account(mut, seeds = [SEALS_SEED, room.key().as_ref()], bump = seals.bump)]
    pub seals: Account<'info, Seals>,
    #[session(signer = signer, authority = player.key())]
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct Tick<'info> {
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    /// CHECK: Instructions sysvar, read to verify the Hydra crank caller.
    #[account(address = Instructions::id())]
    pub instructions_sysvar: UncheckedAccount<'info>,
    #[account(seeds = [SEALS_SEED, room.key().as_ref()], bump = seals.bump)]
    pub seals: Account<'info, Seals>,
}
