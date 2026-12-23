/**
 * The draftable token universe.
 *
 * Every entry is a Pyth Lazer feed republished by the MagicBlock Pricing Oracle on the
 * Ephemeral Rollup. `exponent` comes from the oracle's `pyth_lazer_list.json`: the feed
 * accounts store `+8` on every feed, which is not the price scale.
 *
 * Order matters: the on-chain program stores a pack as indices into this list, and
 * `scripts/src/gen-catalog.ts` generates `programs/bagdraft/src/catalog.rs` from it.
 *
 * A token's place in the list also picks its art. Replacing a token means redrawing its cell
 * in `app/public/scene/ornaments.webp` and `app/assets/share/ornaments/<index>.png`.
 */

export enum Tier {
  BlueChip = 0,
  Alt = 1,
  Meme = 2,
}

export interface CatalogToken {
  symbol: string;
  name: string;
  tier: Tier;
  lazerId: number;
  exponent: number;
}

export const TIER_SIZE = 12;

export const TIER_LABEL: Record<Tier, string> = {
  [Tier.BlueChip]: "Blue chip",
  [Tier.Alt]: "Alt",
  [Tier.Meme]: "Meme",
};

export const CATALOG: readonly CatalogToken[] = [
  { symbol: "BTC", name: "Bitcoin", tier: Tier.BlueChip, lazerId: 1, exponent: -8 },
  { symbol: "ETH", name: "Ethereum", tier: Tier.BlueChip, lazerId: 2, exponent: -8 },
  { symbol: "SOL", name: "Solana", tier: Tier.BlueChip, lazerId: 6, exponent: -8 },
  { symbol: "XRP", name: "XRP", tier: Tier.BlueChip, lazerId: 14, exponent: -8 },
  { symbol: "BNB", name: "BNB", tier: Tier.BlueChip, lazerId: 15, exponent: -8 },
  { symbol: "BCH", name: "Bitcoin Cash", tier: Tier.BlueChip, lazerId: 24, exponent: -8 },
  { symbol: "ADA", name: "Cardano", tier: Tier.BlueChip, lazerId: 16, exponent: -8 },
  { symbol: "AVAX", name: "Avalanche", tier: Tier.BlueChip, lazerId: 18, exponent: -8 },
  { symbol: "LINK", name: "Chainlink", tier: Tier.BlueChip, lazerId: 19, exponent: -8 },
  { symbol: "SUI", name: "Sui", tier: Tier.BlueChip, lazerId: 11, exponent: -8 },
  { symbol: "LTC", name: "Litecoin", tier: Tier.BlueChip, lazerId: 26, exponent: -8 },
  { symbol: "GRAM", name: "Gram", tier: Tier.BlueChip, lazerId: 12, exponent: -8 },

  { symbol: "JUP", name: "Jupiter", tier: Tier.Alt, lazerId: 92, exponent: -8 },
  { symbol: "RAY", name: "Raydium", tier: Tier.Alt, lazerId: 54, exponent: -8 },
  { symbol: "JTO", name: "Jito", tier: Tier.Alt, lazerId: 91, exponent: -8 },
  { symbol: "PYTH", name: "Pyth Network", tier: Tier.Alt, lazerId: 3, exponent: -8 },
  { symbol: "RENDER", name: "Render", tier: Tier.Alt, lazerId: 34, exponent: -8 },
  { symbol: "TAO", name: "Bittensor", tier: Tier.Alt, lazerId: 36, exponent: -8 },
  { symbol: "HYPE", name: "Hyperliquid", tier: Tier.Alt, lazerId: 110, exponent: -8 },
  { symbol: "ONDO", name: "Ondo", tier: Tier.Alt, lazerId: 201, exponent: -8 },
  { symbol: "INJ", name: "Injective", tier: Tier.Alt, lazerId: 46, exponent: -8 },
  { symbol: "TIA", name: "Celestia", tier: Tier.Alt, lazerId: 48, exponent: -8 },
  { symbol: "SEI", name: "Sei", tier: Tier.Alt, lazerId: 51, exponent: -8 },
  { symbol: "NEAR", name: "NEAR Protocol", tier: Tier.Alt, lazerId: 27, exponent: -8 },

  { symbol: "BONK", name: "Bonk", tier: Tier.Meme, lazerId: 9, exponent: -10 },
  { symbol: "WIF", name: "dogwifhat", tier: Tier.Meme, lazerId: 10, exponent: -8 },
  { symbol: "PEPE", name: "Pepe", tier: Tier.Meme, lazerId: 4, exponent: -10 },
  { symbol: "POPCAT", name: "Popcat", tier: Tier.Meme, lazerId: 130, exponent: -8 },
  { symbol: "DOGE", name: "Dogecoin", tier: Tier.Meme, lazerId: 13, exponent: -8 },
  { symbol: "TRUMP", name: "Official Trump", tier: Tier.Meme, lazerId: 203, exponent: -8 },
  { symbol: "PENGU", name: "Pudgy Penguins", tier: Tier.Meme, lazerId: 97, exponent: -8 },
  { symbol: "MEW", name: "cat in a dogs world", tier: Tier.Meme, lazerId: 137, exponent: -8 },
  { symbol: "BOME", name: "Book of Meme", tier: Tier.Meme, lazerId: 81, exponent: -8 },
  { symbol: "FLOKI", name: "Floki", tier: Tier.Meme, lazerId: 49, exponent: -10 },
  { symbol: "SHIB", name: "Shiba Inu", tier: Tier.Meme, lazerId: 20, exponent: -10 },
  { symbol: "NEIRO", name: "Neiro", tier: Tier.Meme, lazerId: 5, exponent: -10 },
];
