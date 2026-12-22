/**
 * Reads every catalog feed on an Ephemeral Rollup and reports price and age.
 * Exits non-zero if any feed is missing, unposted or stale.
 *
 *   pnpm --filter @bagdraft/scripts check:feeds [er-url]
 */
import { Connection } from "@solana/web3.js";

import {
  CATALOG,
  PRICE_ORACLE_PROGRAM_ID,
  catalogFeed,
  decodeFeed,
  displayPrice,
} from "@bagdraft/sdk";

/** The same limit as `MAX_PRICE_AGE_SECONDS` in the program. */
const MAX_AGE_SECONDS = 3;

async function main(): Promise<void> {
  const url = process.argv[2] ?? "https://devnet-as.magicblock.app";
  const connection = new Connection(url, "confirmed");
  const addresses = CATALOG.map((_, index) => catalogFeed(index));
  const accounts = await connection.getMultipleAccountsInfo(addresses);
  const now = Math.floor(Date.now() / 1000);

  let failures = 0;
  CATALOG.forEach((token, index) => {
    const account = accounts[index];
    const label = token.symbol.padEnd(9);
    if (!account || !account.owner.equals(PRICE_ORACLE_PROGRAM_ID)) {
      failures++;
      console.log(`${label} MISSING  ${addresses[index]!.toBase58()}`);
      return;
    }
    const feed = decodeFeed(account.data);
    const age = now - feed.publishTime;
    const ok = feed.postedSlot > 0n && feed.raw > 0n && age <= MAX_AGE_SECONDS;
    if (!ok) failures++;
    const price = displayPrice(feed.raw, token.exponent);
    console.log(
      `${label} ${ok ? "ok   " : "STALE"} ${price.toPrecision(6).padStart(14)}  age ${age}s`,
    );
  });

  console.log(`\n${CATALOG.length - failures}/${CATALOG.length} feeds live on ${url}`);
  if (failures > 0) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
