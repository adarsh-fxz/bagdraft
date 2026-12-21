import { PublicKey } from "@solana/web3.js";

import { CATALOG, type CatalogToken } from "./catalog";

/** MagicBlock Pricing Oracle program. Feed accounts are owned by it on the Ephemeral Rollup. */
export const PRICE_ORACLE_PROGRAM_ID = new PublicKey("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");

/** Feed PDA: `["price_feed", "pyth-lazer", <lazer id as a decimal string>]`. */
export function feedAddress(lazerId: number): PublicKey {
  const text = new TextEncoder();
  return PublicKey.findProgramAddressSync(
    [text.encode("price_feed"), text.encode("pyth-lazer"), text.encode(String(lazerId))],
    PRICE_ORACLE_PROGRAM_ID,
  )[0];
}

const feedCache = new Map<number, PublicKey>();

/** Feed address of a catalog entry by index, memoized. */
export function catalogFeed(index: number): PublicKey {
  const cached = feedCache.get(index);
  if (cached) return cached;
  const token = catalogToken(index);
  const address = feedAddress(token.lazerId);
  feedCache.set(index, address);
  return address;
}

export function catalogToken(index: number): CatalogToken {
  const token = CATALOG[index];
  if (!token) throw new Error(`catalog index ${index} out of range`);
  return token;
}

export interface FeedPrice {
  /** Raw integer price; scale it with the catalog exponent. */
  raw: bigint;
  /** Upstream publish time, unix seconds. */
  publishTime: number;
  /** Local posting slot; 0 means the republisher never wrote this feed. */
  postedSlot: bigint;
}

/**
 * Decodes a `PriceUpdateV3` feed account (Pyth `PriceUpdateV2` layout):
 * discriminator(8) · write_authority(32) · verification_level(1 or 2) ·
 * feed_id(32) · price(i64) · conf(u64) · exponent(i32) · publish_time(i64) ·
 * prev_publish_time(i64) · ema_price(i64) · ema_conf(u64) · posted_slot(u64).
 */
export function decodeFeed(data: Uint8Array): FeedPrice {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  // VerificationLevel is a Borsh enum: 0 = Partial { num_signatures: u8 }, 1 = Full.
  const levelTag = view.getUint8(40);
  let offset = 40 + (levelTag === 0 ? 2 : 1);
  offset += 32; // feed_id
  const raw = view.getBigInt64(offset, true);
  offset += 8 + 8 + 4; // price, conf, exponent
  const publishTime = Number(view.getBigInt64(offset, true));
  offset += 8 + 8 + 8 + 8; // publish_time, prev_publish_time, ema_price, ema_conf
  const postedSlot = view.getBigUint64(offset, true);
  return { raw, publishTime, postedSlot };
}

/** Converts a raw feed price to a float for display only. Never use it for settlement. */
export function displayPrice(raw: bigint, exponent: number): number {
  return Number(raw) * 10 ** exponent;
}
