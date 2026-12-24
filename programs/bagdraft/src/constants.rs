use anchor_lang::prelude::*;

use crate::catalog::TIER_COUNT;

pub const CONFIG_SEED: &[u8] = b"config";
pub const HOUSE_SEED: &[u8] = b"house";
pub const ROOM_SEED: &[u8] = b"room";
pub const VAULT_SEED: &[u8] = b"vault";
pub const SEALS_SEED: &[u8] = b"seals";
pub const NAME_SEED: &[u8] = b"name";
pub const PROFILE_SEED: &[u8] = b"profile";

/// Usernames are short enough for the label of a sled.
pub const MIN_NAME_LENGTH: usize = 3;
pub const MAX_NAME_LENGTH: usize = 12;
/// The app labels bot seats "Bot 1" to "Bot 5", so no player may look like one.
pub const BOT_PREFIX: &str = "bot";
/// Other words the app uses for a seat or for itself.
pub const RESERVED_NAMES: [&str; 3] = ["you", "guest", "bagdraft"];

/// Players per room.
pub const SEATS: usize = 6;
/// Picks per player. The order snakes: it reverses every round.
pub const ROUNDS: usize = 3;
/// Tokens dealt per room: one for every pick.
pub const PACK_SIZE: usize = SEATS * ROUNDS;
/// The pack is dealt evenly from each tier.
pub const PACK_PER_TIER: usize = PACK_SIZE / TIER_COUNT;

/// Marks an empty pick or seat slot.
pub const EMPTY: u8 = u8::MAX;

/// MagicBlock's TEE rollup validator, which every room is delegated to. It is fixed here
/// because anyone may start a full room: a caller who chose the validator could run the
/// draft themselves, and only a TEE keeps the sealed captains private.
pub const TEE_VALIDATOR: Pubkey = pubkey!("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo");

/// Largest accepted gap between an oracle publish time and the rollup clock. Feeds publish
/// every second, so an older price means that the feed has stopped.
pub const MAX_PRICE_AGE_SECONDS: i64 = 3;

/// Scores are bag returns in parts per million (10_000 ppm = 1%).
pub const SCORE_SCALE: i128 = 1_000_000;

/// Payout split of the pot, in basis points. The house keeps the remainder (5% plus dust).
pub const BPS: u64 = 10_000;
pub const WINNER_SHARE_BPS: u64 = 7_000;
pub const RUNNER_UP_SHARE_BPS: u64 = 2_500;

/// Races last one to ten minutes, well inside the hour that a session key is valid.
pub const MIN_MATCH_SECONDS: u32 = 60;
pub const MAX_MATCH_SECONDS: u32 = 600;

/// Seconds after the last pick for sealing a captain before the opening bell.
pub const CAPTAIN_LOCK_SECONDS: i64 = 10;

/// Seconds after the fill window when anyone, not only the host, may cancel an unfilled room.
pub const ABANDON_SECONDS: i64 = 600;
/// Seconds a deal may stay pending before anyone may abort the room.
pub const ABORT_DEAL_SECONDS: i64 = 120;

/// A deal request can be retried once it has been pending this long.
pub const DEAL_RETRY_SECONDS: i64 = 30;

/// Seed of the single Hydra crank each room sponsors: `["crank", room, CRANK_SEED]`.
pub const CRANK_SEED: [u8; 32] = [0u8; 32];

/// Pessimistic tick rate used to bound the crank's iteration count.
pub const MAX_TICKS_PER_SECOND: u64 = 4;
/// Extra crank lifetime after the bell, so `finalize` has time to land.
pub const CRANK_GRACE_SECONDS: u64 = 600;

/// The legacy Magic program and vault that Hydra's ephemeral `Create` and `Cancel` expect.
pub const HYDRA_MAGIC_PROGRAM_ID: Pubkey = pubkey!("Magic11111111111111111111111111111111111111");
pub const HYDRA_MAGIC_VAULT_ID: Pubkey = pubkey!("MagicVau1t999999999999999999999999999999999");
