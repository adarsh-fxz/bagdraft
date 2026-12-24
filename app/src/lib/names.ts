import { PublicKey } from "@solana/web3.js";

import { client } from "./chain";
import type { Names } from "./format";

/** Reads the usernames of these wallets from Solana. */
export async function fetchNames(wallets: readonly PublicKey[]): Promise<Names> {
  const names = await client.fetchNames(wallets);
  return new Map(wallets.map((wallet, index) => [wallet.toBase58(), names[index] ?? null]));
}
