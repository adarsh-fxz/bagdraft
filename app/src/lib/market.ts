import { CATALOG } from "@bagdraft/sdk";

/** CoinGecko ids in catalog order. */
const COINGECKO_IDS = [
  "bitcoin",
  "ethereum",
  "solana",
  "ripple",
  "binancecoin",
  "dogecoin",
  "cardano",
  "avalanche-2",
  "chainlink",
  "sui",
  "litecoin",
  "the-open-network",
  "jupiter-exchange-solana",
  "raydium",
  "jito-governance-token",
  "pyth-network",
  "render-token",
  "bittensor",
  "hyperliquid",
  "ondo-finance",
  "injective-protocol",
  "celestia",
  "sei-network",
  "drift-protocol",
  "bonk",
  "dogwifcoin",
  "pepe",
  "popcat",
  "fartcoin",
  "official-trump",
  "pudgy-penguins",
  "cat-in-a-dogs-world",
  "book-of-meme",
  "floki",
  "shiba-inu",
  "peanut-the-squirrel",
] as const;

const HOURS = 24;
const TIMEOUT_MS = 6_000;

const MARKETS_URL = `https://api.coingecko.com/api/v3/coins/markets?${new URLSearchParams({
  vs_currency: "usd",
  ids: COINGECKO_IDS.join(","),
  sparkline: "true",
  price_change_percentage: "24h",
  per_page: "50",
})}`;

interface Market {
  id: string;
  current_price: number | null;
  price_change_percentage_24h: number | null;
  sparkline_in_7d: { price: number[] } | null;
}

/** The last day of a token, to which the interface adds the live oracle price. */
export interface Day {
  /** Price 24 hours ago, in dollars. */
  open: number;
  /** The source's own latest price, in dollars. */
  last: number;
  /** Hourly prices since then. */
  hours: number[];
}

/** One day per catalog token; null where the source has none. */
export type Days = (Day | null)[];

function toDay(market: Market | undefined): Day | null {
  const { current_price: price, price_change_percentage_24h: change } = market ?? {};
  const hours = market?.sparkline_in_7d?.price.slice(-HOURS) ?? [];
  if (price == null || change == null || hours.length < HOURS) return null;
  const open = price / (1 + change / 100);
  return Number.isFinite(open) && open > 0 ? { open, last: price, hours } : null;
}

/** The past day of every catalog token in one request. Works on the server and in a browser. */
export async function fetchDays(init?: RequestInit): Promise<Days> {
  const response = await fetch(MARKETS_URL, { signal: AbortSignal.timeout(TIMEOUT_MS), ...init });
  if (!response.ok) throw new Error(`CoinGecko answered ${response.status}`);
  const markets = new Map(((await response.json()) as Market[]).map((entry) => [entry.id, entry]));
  return CATALOG.map((_, token) => toDay(markets.get(COINGECKO_IDS[token]!)));
}
