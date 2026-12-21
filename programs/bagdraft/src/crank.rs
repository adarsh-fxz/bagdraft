//! The room's Hydra crank: one scheduled `tick` that runs the pick clock and the bells.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::SysvarId;
use ephemeral_rollups_sdk::magic_accounts::rent as magic_account_rent;
use hydra_api::instruction::SchedMeta;
use hydra_api::state::{crank_account_size, region_len_for};

use crate::catalog::CATALOG;
use crate::constants::PACK_SIZE;

/// Accounts of `tick` before the feeds: room, instructions sysvar, seals.
const TICK_FIXED_ACCOUNTS: usize = 3;

/// Accounts of the scheduled `tick`: the room, the instructions sysvar (for the caller
/// check), the sealed captains, and the feed of every pack slot in pack order.
/// No signers, and never the crank itself.
pub fn tick_metas(room: &Pubkey, seals: &Pubkey, pack: &[u8; PACK_SIZE]) -> Vec<SchedMeta> {
    let mut metas = Vec::with_capacity(TICK_FIXED_ACCOUNTS + PACK_SIZE);
    metas.push(SchedMeta::writable(room.to_bytes()));
    metas.push(SchedMeta::readonly(Instructions::id().to_bytes()));
    metas.push(SchedMeta::readonly(seals.to_bytes()));
    for &token in pack {
        metas.push(SchedMeta::readonly(CATALOG[token as usize].feed.to_bytes()));
    }
    metas
}

pub fn tick_data() -> Vec<u8> {
    anchor_lang::InstructionData::data(&crate::instruction::Tick {})
}

/// Rollup rent of the crank account. The metas count and data length are the same
/// for every pack, so this is known before the deal.
pub fn crank_rent() -> u64 {
    let region = region_len_for(TICK_FIXED_ACCOUNTS + PACK_SIZE, tick_data().len());
    magic_account_rent(crank_account_size(region) as u32)
}
