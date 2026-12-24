use anchor_lang::prelude::*;

use crate::constants::{EMPTY, MAX_NAME_LENGTH, PACK_SIZE, SEATS};

/// Global settings and the house bank that funds bot seats. Lives on Solana only.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// The stablecoin rooms are played in.
    pub mint: Pubkey,
    /// Token account owned by this config PDA: funds bot seats, receives fees and bot winnings.
    pub house_vault: Pubkey,
    pub buy_in: u64,
    /// Seconds a human has to pick before the crank picks for them.
    pub pick_seconds: u8,
    /// Seconds a bot waits before its pick, so the draft reads like a draft.
    pub bot_pick_seconds: u8,
    /// Seconds after creation before anyone may fill a room with bots.
    pub fill_seconds: u16,
    /// Rollup slots between crank ticks.
    pub tick_interval_slots: u32,
    pub next_room_id: u64,
    pub bump: u8,
    pub house_bump: u8,
}

/// Each seat's sealed captain. Delegated with the room to the TEE rollup, where a private
/// permission with no members keeps it unreadable to everyone; only the program reads it,
/// at the opening bell.
#[account]
#[derive(InitSpace)]
pub struct Seals {
    pub room: Pubkey,
    pub bump: u8,
    /// Pack slot each seat sealed as captain, `EMPTY` if none.
    pub captains: [u8; SEATS],
}

/// Marks a username as taken. Its address comes from the name, so a name can exist only once.
/// Lives on Solana only.
#[account]
#[derive(InitSpace)]
pub struct NameRecord {
    pub owner: Pubkey,
}

/// The username of a wallet. Its address comes from the wallet, so a wallet can have only one.
/// Lives on Solana only.
#[account]
#[derive(InitSpace)]
pub struct Profile {
    #[max_len(MAX_NAME_LENGTH)]
    pub name: String,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum RoomState {
    /// Taking seats on Solana.
    Open,
    /// Full and delegated; waiting for a deal request on the rollup.
    Starting,
    /// VRF requested; waiting for the callback.
    Dealing,
    /// Pack and pick order are set; waiting for the crank to be created.
    Dealt,
    /// Snake draft in progress.
    Drafting,
    /// Bags are racing on live prices.
    Live,
    /// Final prices and ranks are recorded.
    Ended,
    /// Payouts sent on Solana.
    Settled,
    /// Called off before the draft; buy-ins are refundable on Solana.
    Cancelled,
}

#[account]
#[derive(InitSpace)]
pub struct Room {
    pub id: u64,
    pub bump: u8,
    pub vault_bump: u8,
    pub state: RoomState,
    pub creator: Pubkey,
    pub buy_in: u64,
    pub match_seconds: u32,
    pub pick_seconds: u8,
    pub bot_pick_seconds: u8,
    pub tick_interval_slots: u32,
    pub created_at: i64,
    pub fill_deadline: i64,

    /// Seat owners. Bot seats hold the default key and are flagged in `bot_mask`.
    pub seats: [Pubkey; SEATS],
    pub seat_count: u8,
    pub bot_mask: u8,

    pub deal_requested_at: i64,
    pub randomness: [u8; 32],
    /// Catalog index of each pack slot, grouped by tier.
    pub pack: [u8; PACK_SIZE],
    /// Seat at each draft position for the first round.
    pub order: [u8; SEATS],
    /// Pack slot taken at each pick number, `EMPTY` until made.
    pub picks: [u8; PACK_SIZE],
    pub pick_no: u8,
    pub turn_started_at: i64,
    pub crank: Pubkey,

    /// Raw oracle price per pack slot at the opening bell and at the final bell.
    pub entry_prices: [i64; PACK_SIZE],
    pub exit_prices: [i64; PACK_SIZE],
    pub live_at: i64,
    pub ends_at: i64,

    /// Bag return per seat, in parts per million.
    pub scores: [i64; SEATS],
    /// The captain each seat races with, `EMPTY` until the opening bell reveals them.
    pub captains: [u8; SEATS],
    pub winner: u8,
    pub runner_up: u8,
}

impl Room {
    pub fn is_bot(&self, seat: usize) -> bool {
        self.bot_mask & (1 << seat) != 0
    }

    pub fn seat_of(&self, player: &Pubkey) -> Option<usize> {
        (0..self.seat_count as usize)
            .find(|&seat| !self.is_bot(seat) && self.seats[seat] == *player)
    }

    pub fn reset_draft(&mut self) {
        self.pack = [EMPTY; PACK_SIZE];
        self.order = [EMPTY; SEATS];
        self.picks = [EMPTY; PACK_SIZE];
        self.captains = [EMPTY; SEATS];
        self.winner = EMPTY;
        self.runner_up = EMPTY;
    }
}
