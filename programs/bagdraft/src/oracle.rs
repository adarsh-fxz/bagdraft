//! Reads MagicBlock Pricing Oracle feeds on the Ephemeral Rollup.
//!
//! Feeds are `PriceUpdateV3` accounts owned by the oracle program with Pyth's
//! `PriceUpdateV2` layout, so they are decoded unchecked after verifying key and owner.
//! Base-layer copies are stale; this must only run on the rollup.

use anchor_lang::prelude::*;
use pyth_solana_receiver_sdk::price_update::PriceUpdateV2;

use crate::constants::MAX_PRICE_AGE_SECONDS;
use crate::error::BagdraftError;

pub const PRICE_ORACLE_PROGRAM_ID: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");

/// Raw price of `expected` feed, validated for identity, posting and freshness.
/// Only ratios of prices from the same feed are used, so the exponent never matters here.
pub fn read_price(feed: &AccountInfo, expected: &Pubkey, now: i64) -> Result<i64> {
    require_keys_eq!(*feed.key, *expected, BagdraftError::WrongFeed);
    require_keys_eq!(
        *feed.owner,
        PRICE_ORACLE_PROGRAM_ID,
        BagdraftError::WrongFeed
    );

    let data = feed.try_borrow_data()?;
    let update = PriceUpdateV2::try_deserialize_unchecked(&mut &data[..])
        .map_err(|_| error!(BagdraftError::WrongFeed))?;
    let message = &update.price_message;

    // The stored feed id is the feed account's own address.
    require!(
        message.feed_id == expected.to_bytes(),
        BagdraftError::WrongFeed
    );
    require!(update.posted_slot > 0, BagdraftError::StalePrice);
    require!(message.price > 0, BagdraftError::StalePrice);
    require!(
        now.saturating_sub(message.publish_time) <= MAX_PRICE_AGE_SECONDS,
        BagdraftError::StalePrice
    );
    Ok(message.price)
}
