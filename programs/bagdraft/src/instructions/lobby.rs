//! Base-layer lobby: create a room, take seats, fill empty seats with bots.

use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::constants::{
    CONFIG_SEED, EMPTY, MAX_MATCH_SECONDS, MIN_MATCH_SECONDS, PACK_SIZE, ROOM_SEED, SEALS_SEED,
    SEATS, VAULT_SEED,
};
use crate::error::BagdraftError;
use crate::seals::permission_rent;
use crate::state::{Config, Room, RoomState, Seals};

/// Opens a room and seats the creator, who pays the buy-in into the room vault. Also
/// creates the room's seals, funded for the permission that hides them on the rollup.
pub fn create_room(ctx: Context<CreateRoom>, match_seconds: u32) -> Result<()> {
    require!(
        (MIN_MATCH_SECONDS..=MAX_MATCH_SECONDS).contains(&match_seconds),
        BagdraftError::InvalidMatchLength
    );
    let config = &mut ctx.accounts.config;
    let now = Clock::get()?.unix_timestamp;

    let room = &mut ctx.accounts.room;
    room.id = config.next_room_id;
    room.bump = ctx.bumps.room;
    room.vault_bump = ctx.bumps.vault;
    room.state = RoomState::Open;
    room.creator = ctx.accounts.creator.key();
    room.buy_in = config.buy_in;
    room.match_seconds = match_seconds;
    room.pick_seconds = config.pick_seconds;
    room.bot_pick_seconds = config.bot_pick_seconds;
    room.tick_interval_slots = config.tick_interval_slots;
    room.created_at = now;
    room.fill_deadline = now + i64::from(config.fill_seconds);
    room.seats[0] = ctx.accounts.creator.key();
    room.seat_count = 1;
    room.reset_draft();
    room.entry_prices = [0; PACK_SIZE];
    room.exit_prices = [0; PACK_SIZE];

    config.next_room_id = config
        .next_room_id
        .checked_add(1)
        .ok_or(BagdraftError::Overflow)?;

    let seals = &mut ctx.accounts.seals;
    seals.room = room.key();
    seals.bump = ctx.bumps.seals;
    seals.captains = [EMPTY; SEATS];
    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.key(),
            system_program::Transfer {
                from: ctx.accounts.creator.to_account_info(),
                to: ctx.accounts.seals.to_account_info(),
            },
        ),
        permission_rent(),
    )?;

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.key(),
            Transfer {
                from: ctx.accounts.creator_token.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.creator.to_account_info(),
            },
        ),
        room.buy_in,
    )
}

/// Takes the next free seat and pays the buy-in.
pub fn join_room(ctx: Context<JoinRoom>) -> Result<()> {
    let room = &mut ctx.accounts.room;
    let player = ctx.accounts.player.key();
    require!(room.state == RoomState::Open, BagdraftError::WrongState);
    require!((room.seat_count as usize) < SEATS, BagdraftError::RoomFull);
    require!(
        room.seat_of(&player).is_none(),
        BagdraftError::AlreadySeated
    );

    let seat = room.seat_count as usize;
    room.seats[seat] = player;
    room.seat_count += 1;

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.key(),
            Transfer {
                from: ctx.accounts.player_token.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.player.to_account_info(),
            },
        ),
        room.buy_in,
    )
}

/// Seats bots in every empty seat; the house vault pays their buy-ins. The creator can
/// call it at any time, anyone else once the fill window has passed.
pub fn fill_with_bots(ctx: Context<FillWithBots>) -> Result<()> {
    let room = &mut ctx.accounts.room;
    require!(room.state == RoomState::Open, BagdraftError::WrongState);
    let empty = SEATS - room.seat_count as usize;
    require!(empty > 0, BagdraftError::RoomFull);
    if ctx.accounts.caller.key() != room.creator {
        let now = Clock::get()?.unix_timestamp;
        require!(now >= room.fill_deadline, BagdraftError::FillWindowOpen);
    }

    let amount = room
        .buy_in
        .checked_mul(empty as u64)
        .ok_or(BagdraftError::Overflow)?;
    require!(
        ctx.accounts.house_vault.amount >= amount,
        BagdraftError::HouseUnderfunded
    );

    for seat in room.seat_count as usize..SEATS {
        room.seats[seat] = Pubkey::default();
        room.bot_mask |= 1 << seat;
    }
    room.seat_count = SEATS as u8;

    let config = &ctx.accounts.config;
    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            Transfer {
                from: ctx.accounts.house_vault.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: config.to_account_info(),
            },
            &[&[CONFIG_SEED, &[config.bump]]],
        ),
        amount,
    )
}

#[derive(Accounts)]
pub struct CreateRoom<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = mint)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = creator,
        space = 8 + Room::INIT_SPACE,
        seeds = [ROOM_SEED, &config.next_room_id.to_le_bytes()],
        bump,
    )]
    pub room: Account<'info, Room>,
    #[account(
        init,
        payer = creator,
        seeds = [VAULT_SEED, room.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = room,
    )]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        init,
        payer = creator,
        space = 8 + Seals::INIT_SPACE,
        seeds = [SEALS_SEED, room.key().as_ref()],
        bump,
    )]
    pub seals: Account<'info, Seals>,
    #[account(mut, token::mint = mint, token::authority = creator)]
    pub creator_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinRoom<'info> {
    pub player: Signer<'info>,
    #[account(mut, seeds = [ROOM_SEED, &room.id.to_le_bytes()], bump = room.bump)]
    pub room: Account<'info, Room>,
    #[account(mut, seeds = [VAULT_SEED, room.key().as_ref()], bump = room.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = vault.mint, token::authority = player)]
    pub player_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct FillWithBots<'info> {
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

const _: () = assert!(SEATS <= 8, "bot_mask is a u8");
const _: () = assert!(PACK_SIZE < EMPTY as usize, "EMPTY must not be a valid slot");
