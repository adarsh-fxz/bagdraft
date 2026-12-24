//! BAGDRAFT: a fantasy snake draft of real tokens.
//!
//! Six players buy in on Solana. MagicBlock VRF deals a pack of tokens and the pick
//! order on an Ephemeral Rollup, players snake-draft three tokens each, and the bags
//! race on live Pricing Oracle feeds. A Hydra crank runs the pick clock and the bells.
//! The room commits back to Solana, where the pot is paid out.
//!
//! Layer of each instruction: base (Solana) or ER (Ephemeral Rollup).

#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::ephemeral;
use session_keys::{session_auth_or, SessionError};

pub mod catalog;
pub mod constants;
pub mod crank;
pub mod error;
pub mod instructions;
pub mod logic;
pub mod oracle;
pub mod seals;
pub mod state;

use instructions::*;

declare_id!("3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co");

#[ephemeral]
#[program]
pub mod bagdraft {
    use super::*;

    /// Base. Creates the config and the house vault.
    pub fn init_config(ctx: Context<InitConfig>, params: ConfigParams) -> Result<()> {
        instructions::init_config(ctx, params)
    }

    /// Base. Admin retunes buy-in and timing for new rooms.
    pub fn update_config(ctx: Context<UpdateConfig>, params: ConfigParams) -> Result<()> {
        instructions::update_config(ctx, params)
    }

    /// Base. Gives the player's wallet a username, once and for good.
    pub fn claim_name(ctx: Context<ClaimName>, name: String) -> Result<()> {
        instructions::claim_name(ctx, name)
    }

    /// Base. Opens a room with the creator in seat 0.
    pub fn create_room(ctx: Context<CreateRoom>, match_seconds: u32) -> Result<()> {
        instructions::create_room(ctx, match_seconds)
    }

    /// Base. Takes the next free seat.
    pub fn join_room(ctx: Context<JoinRoom>) -> Result<()> {
        instructions::join_room(ctx)
    }

    /// Base. Seats house bots in every empty seat.
    pub fn fill_with_bots(ctx: Context<FillWithBots>) -> Result<()> {
        instructions::fill_with_bots(ctx)
    }

    /// Base. Delegates a full room to the rollup.
    pub fn start_room(ctx: Context<StartRoom>, room_id: u64) -> Result<()> {
        instructions::start_room(ctx, room_id)
    }

    /// ER. Requests the VRF deal.
    pub fn deal(ctx: Context<Deal>) -> Result<()> {
        instructions::deal(ctx)
    }

    /// ER. VRF callback that deals the pack and the pick order.
    pub fn callback_deal(ctx: Context<CallbackDeal>, randomness: [u8; 32]) -> Result<()> {
        instructions::callback_deal(ctx, randomness)
    }

    /// ER. Creates the crank and starts the pick clock.
    pub fn start_draft(ctx: Context<StartDraft>) -> Result<()> {
        instructions::start_draft(ctx)
    }

    /// ER. Drafts a pack slot, signed by the player or their session key.
    #[session_auth_or(
        ctx.accounts.player.key() == ctx.accounts.signer.key(),
        SessionError::InvalidToken
    )]
    pub fn pick(ctx: Context<MakePick>, slot: u8) -> Result<()> {
        instructions::pick(ctx, slot)
    }

    /// ER. Seals one of the player's picks as captain, hidden on the TEE until the race starts.
    #[session_auth_or(
        ctx.accounts.player.key() == ctx.accounts.signer.key(),
        SessionError::InvalidToken
    )]
    pub fn seal_captain(ctx: Context<SealCaptain>, slot: u8) -> Result<()> {
        instructions::seal_captain(ctx, slot)
    }

    /// ER, crank only. Auto-picks and rings the opening and final bells.
    pub fn tick(ctx: Context<Tick>) -> Result<()> {
        instructions::tick(ctx)
    }

    /// ER. Stops the crank and commits the ended room back to Solana.
    pub fn finalize(ctx: Context<Finalize>) -> Result<()> {
        instructions::finalize(ctx)
    }

    /// ER. Calls off a room whose deal never landed and returns it to Solana.
    pub fn abort_room(ctx: Context<AbortRoom>) -> Result<()> {
        instructions::abort_room(ctx)
    }

    /// Base. Cancels an unfilled room, or refunds an aborted one.
    pub fn refund<'info>(ctx: Context<'info, Refund<'info>>) -> Result<()> {
        instructions::refund(ctx)
    }

    /// Base. Pays out the pot.
    pub fn settle(ctx: Context<Settle>) -> Result<()> {
        instructions::settle(ctx)
    }
}
