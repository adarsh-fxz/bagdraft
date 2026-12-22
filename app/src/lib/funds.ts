import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { LAMPORTS_PER_SOL, type PublicKey } from "@solana/web3.js";

import { MINT, baseConnection } from "./chain";
import { PlayerError } from "./errors";

/** Below this a player may run out of SOL for a room's rent and fees. */
export const SOL_FLOOR = 0.02 * LAMPORTS_PER_SOL;
/** The faucet fills a player up to this much. A room costs its creator about 0.004 SOL. */
export const SOL_GRANT = 0.035 * LAMPORTS_PER_SOL;

export interface Balances {
  lamports: number;
  /** Test stablecoin in base units. */
  tokens: bigint;
}

/** SOL and test-stablecoin balances of `owner` on Solana. */
export async function fetchBalances(owner: PublicKey): Promise<Balances> {
  const [lamports, token] = await Promise.all([
    baseConnection.getBalance(owner),
    baseConnection
      .getTokenAccountBalance(getAssociatedTokenAddressSync(MINT, owner))
      .catch(() => null),
  ]);
  return { lamports, tokens: BigInt(token?.value.amount ?? 0) };
}

export const canPay = (balances: Balances, buyIn: bigint) =>
  balances.lamports >= SOL_FLOOR && balances.tokens >= buyIn;

const requests = new Map<string, Promise<void>>();

/**
 * Asks the faucet to top up `address`. Resolves once the funds have arrived. The faucet
 * turns down a second request, so callers at the same time share one.
 */
export function requestFunds(address: PublicKey): Promise<void> {
  const key = address.toBase58();
  const underway = requests.get(key);
  if (underway) return underway;
  const request = askFaucet(key).finally(() => requests.delete(key));
  requests.set(key, request);
  return request;
}

async function askFaucet(address: string): Promise<void> {
  const response = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address }),
  });
  // 409 means the wallet already holds enough.
  if (response.ok || response.status === 409) return;
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  throw new PlayerError(body.error ?? "The faucet is unavailable. Try again in a minute.");
}

/** Makes sure `owner` can pay a buy-in and its fees, using the faucet if needed. */
export async function ensureFunds(owner: PublicKey, buyIn: bigint): Promise<void> {
  if (!canPay(await fetchBalances(owner), buyIn)) await requestFunds(owner);
}
