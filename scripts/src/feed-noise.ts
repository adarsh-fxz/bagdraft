/**
 * Watches the price feeds for a minute on the rollup that rooms run on and reports how
 * much each one flickers. A feed that jumps back and forth between two quotes can decide
 * a race that the token itself did not.
 *
 *   pnpm --filter @bagdraft/scripts check:noise [lazer-id ...]
 *
 * Extra lazer ids are measured next to the catalog, to compare possible replacements.
 */
import { Keypair, type PublicKey } from "@solana/web3.js";

import {
  CATALOG,
  DEVNET_TEE,
  authenticateTee,
  decodeFeed,
  feedAddress,
  teeConnection,
} from "@bagdraft/sdk";

import { sleep } from "./lib/env";

const WATCH_MS = 60_000;
const SAMPLE_MS = 400;
const ACCOUNTS_PER_CALL = 100;
/** Samples on each side of the one whose neighbours give its expected price. */
const WINDOW = 4;
/** One basis point is 0.01%. */
const BPS = 10_000;

interface Watched {
  label: string;
  address: PublicKey;
  prices: number[];
  publishTimes: Set<number>;
  oldest: number;
}

const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

/** Typical and largest distance of a price from the median of its neighbours, in bps. */
function noise(prices: number[]): { typical: number; largest: number } {
  const distances = prices.map((price, index) => {
    const around = prices.slice(Math.max(0, index - WINDOW), index + WINDOW + 1);
    return Math.abs(price / middle(around) - 1) * BPS;
  });
  const mean = distances.reduce((sum, distance) => sum + distance, 0) / distances.length;
  return { typical: mean, largest: Math.max(...distances) };
}

async function main(): Promise<void> {
  const extra = process.argv.slice(2).map(Number);
  const watch = (label: string, lazerId: number): Watched => ({
    label,
    address: feedAddress(lazerId),
    prices: [],
    publishTimes: new Set(),
    oldest: 0,
  });
  const feeds = [
    ...CATALOG.map((token) => watch(token.symbol, token.lazerId)),
    ...extra.map((lazerId) => watch(`#${lazerId}`, lazerId)),
  ];

  const connection = teeConnection(
    DEVNET_TEE,
    await authenticateTee(DEVNET_TEE, Keypair.generate()),
  );
  const pages = Array.from({ length: Math.ceil(feeds.length / ACCOUNTS_PER_CALL) }, (_, page) =>
    feeds.slice(page * ACCOUNTS_PER_CALL, (page + 1) * ACCOUNTS_PER_CALL),
  );
  for (const end = Date.now() + WATCH_MS; Date.now() < end; await sleep(SAMPLE_MS)) {
    await Promise.all(
      pages.map(async (page) => {
        const accounts = await connection.getMultipleAccountsInfo(page.map((f) => f.address));
        const now = Date.now() / 1000;
        page.forEach((feed, index) => {
          const account = accounts[index];
          if (!account) return;
          const { raw, publishTime } = decodeFeed(account.data);
          feed.prices.push(Number(raw));
          feed.publishTimes.add(publishTime);
          feed.oldest = Math.max(feed.oldest, now - publishTime);
        });
      }),
    );
  }

  const rows = feeds
    .filter((feed) => feed.prices.length > 0 && feed.prices.every((price) => price > 0))
    .map((feed) => {
      const { typical, largest } = noise(feed.prices);
      return {
        feed: feed.label,
        "typical (bps)": Number(typical.toFixed(2)),
        "largest (bps)": Number(largest.toFixed(1)),
        "range (bps)": Number(
          ((Math.max(...feed.prices) / Math.min(...feed.prices) - 1) * BPS).toFixed(1),
        ),
        "oldest (s)": Math.round(feed.oldest),
        updates: feed.publishTimes.size,
        samples: feed.prices.length,
      };
    })
    .sort((a, b) => b["typical (bps)"] - a["typical (bps)"]);
  console.table(rows);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
