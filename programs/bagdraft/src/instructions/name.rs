//! Base-layer usernames: one per wallet, each held by one wallet.

use anchor_lang::prelude::*;

use crate::constants::{NAME_SEED, PROFILE_SEED};
use crate::error::BagdraftError;
use crate::logic::{is_reserved_name, is_well_formed_name};
use crate::state::{NameRecord, Profile};

/// Gives the player's wallet a username. Both accounts are created here and nothing changes
/// or closes them, so a name stays with its wallet for good. The app offers this to connected
/// wallets only, because a guest key disappears with its browser; on chain both look the same.
pub fn claim_name(ctx: Context<ClaimName>, name: String) -> Result<()> {
    require!(is_well_formed_name(&name), BagdraftError::InvalidName);
    require!(!is_reserved_name(&name), BagdraftError::ReservedName);
    ctx.accounts.name_record.owner = ctx.accounts.player.key();
    ctx.accounts.profile.name = name;
    Ok(())
}

#[derive(Accounts)]
#[instruction(name: String)]
pub struct ClaimName<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(
        init,
        payer = player,
        space = 8 + NameRecord::INIT_SPACE,
        seeds = [NAME_SEED, name.as_bytes()],
        bump,
    )]
    pub name_record: Account<'info, NameRecord>,
    #[account(
        init,
        payer = player,
        space = 8 + Profile::INIT_SPACE,
        seeds = [PROFILE_SEED, player.key().as_ref()],
        bump,
    )]
    pub profile: Account<'info, Profile>,
    pub system_program: Program<'info, System>,
}
