import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { LAMPORTS_PER_SOL, type PublicKey } from "@solana/web3.js";

import { MINT, baseConnection } from "./chain";
import { PlayerError } from "./errors";

const sol = (amount: number) => Math.round(amount * LAMPORTS_PER_SOL);

/**
 * How much SOL a wallet needs. Below `floor` the faucet fills it up to `grant`, which is kept
 * small because everyone draws from the same faucet.
 */
export const SOL_NEEDS = {
  /** A room against bots costs 0.0097 SOL in rent and fees. The grant covers two. */
  play: { floor: sol(0.0101), grant: sol(0.02) },
  /**
   * Opening a session takes another 0.0108 SOL from a connected wallet, before any room, and
   * the grant leaves 0.001 for claiming a username.
   */
  session: { floor: sol(0.021), grant: sol(0.032) },
} as const;

/** A username costs 0.0008 SOL in rent. The wallet has to keep a little to stay open itself. */
export const NAME_FLOOR = sol(0.002);

export type Purpose = keyof typeof SOL_NEEDS;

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
  balances.lamports >= SOL_NEEDS.play.floor && balances.tokens >= buyIn;

const requests = new Map<string, Promise<void>>();

/**
 * Asks the faucet to top up `address`. Resolves once the funds have arrived. The faucet
 * turns down a second request, so callers at the same time share one.
 */
export function requestFunds(address: PublicKey, purpose: Purpose = "play"): Promise<void> {
  const key = address.toBase58();
  const underway = requests.get(key);
  if (underway) return underway;
  const request = askFaucet(key, purpose).finally(() => requests.delete(key));
  requests.set(key, request);
  return request;
}

async function askFaucet(address: string, purpose: Purpose): Promise<void> {
  const response = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address, purpose }),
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
