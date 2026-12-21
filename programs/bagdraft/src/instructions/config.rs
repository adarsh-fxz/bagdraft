use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::constants::{CONFIG_SEED, HOUSE_SEED};
use crate::error::BagdraftError;
use crate::state::Config;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy)]
pub struct ConfigParams {
    pub buy_in: u64,
    pub pick_seconds: u8,
    pub bot_pick_seconds: u8,
    pub fill_seconds: u16,
    pub tick_interval_slots: u32,
}

impl ConfigParams {
    fn validate(&self) -> Result<()> {
        require!(self.buy_in > 0, BagdraftError::InvalidTiming);
        require!(
            (3..=60).contains(&self.pick_seconds),
            BagdraftError::InvalidTiming
        );
        require!(
            self.bot_pick_seconds < self.pick_seconds,
            BagdraftError::InvalidTiming
        );
        require!(self.fill_seconds <= 3_600, BagdraftError::InvalidTiming);
        require!(self.tick_interval_slots > 0, BagdraftError::InvalidTiming);
        Ok(())
    }

    fn apply(&self, config: &mut Config) {
        config.buy_in = self.buy_in;
        config.pick_seconds = self.pick_seconds;
        config.bot_pick_seconds = self.bot_pick_seconds;
        config.fill_seconds = self.fill_seconds;
        config.tick_interval_slots = self.tick_interval_slots;
    }
}

/// Base layer. Creates the config and the house vault that backs bot seats.
pub fn init_config(ctx: Context<InitConfig>, params: ConfigParams) -> Result<()> {
    params.validate()?;
    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.mint = ctx.accounts.mint.key();
    config.house_vault = ctx.accounts.house_vault.key();
    config.next_room_id = 0;
    config.bump = ctx.bumps.config;
    config.house_bump = ctx.bumps.house_vault;
    params.apply(config);
    Ok(())
}

/// Base layer. Retunes timing and buy-in for rooms created afterwards.
pub fn update_config(ctx: Context<UpdateConfig>, params: ConfigParams) -> Result<()> {
    params.validate()?;
    params.apply(&mut ctx.accounts.config);
    Ok(())
}

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    pub mint: Account<'info, Mint>,
    #[account(
        init,
        payer = admin,
        seeds = [HOUSE_SEED],
        bump,
        token::mint = mint,
        token::authority = config,
    )]
    pub house_vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}
