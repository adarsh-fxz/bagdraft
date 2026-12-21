import { readFileSync } from "node:fs";
import { homedir } from "node:os";

import { Keypair } from "@solana/web3.js";

export function loadKeypair(path: string): Keypair {
  const resolved = path.startsWith("~/") ? `${homedir()}${path.slice(1)}` : path;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(resolved, "utf8"))));
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set; see .env.example`);
  return value;
}

/** Admin wallet: config admin and fee payer for setup. */
export const adminKeypair = () =>
  loadKeypair(process.env.BAGDRAFT_ADMIN_KEYPAIR ?? "~/.config/solana/id.json");

/** Mint authority of the test stablecoin, also used by the app's faucet route. */
export const faucetKeypair = () => loadKeypair(requireEnv("BAGDRAFT_FAUCET_KEYPAIR"));

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
