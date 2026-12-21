import { PublicKey } from "@solana/web3.js";

import idl from "./idl/bagdraft.json";

export const PROGRAM_ID = new PublicKey(idl.address);

/** Hydra's ephemeral program: room cranks live on the rollup under it. */
export const HYDRA_EPHEMERAL_PROGRAM_ID = new PublicKey(
  "eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf",
);
export const DELEGATION_PROGRAM_ID = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
/** MagicBlock's permission program: ER-local permissions on the TEE rollup. */
export const PERMISSION_PROGRAM_ID = new PublicKey("ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1");

export const SEATS = 6;
export const ROUNDS = 3;
export const PACK_SIZE = SEATS * ROUNDS;
export const TIER_COUNT = 3;
/** The pack is dealt evenly from each tier and grouped by tier. */
export const PACK_PER_TIER = PACK_SIZE / TIER_COUNT;
/** Marks an empty pick or seat in room arrays. */
export const EMPTY = 255;
/** Pot split in basis points; the house keeps the rest. Mirrors the program. */
export const WINNER_SHARE_BPS = 7_000n;
export const RUNNER_UP_SHARE_BPS = 2_500n;
/** Seconds past the fill window after which anyone may cancel an unfilled room. */
export const ABANDON_SECONDS = 600;
/** Seconds after the last pick for sealing a captain before the opening bell. */
export const CAPTAIN_LOCK_SECONDS = 10;
/** Scores are bag returns in parts per million. */
export const SCORE_SCALE = 1_000_000;

export interface Cluster {
  name: "devnet" | "mainnet";
  baseRpc: string;
  erRpc: string;
  erWs: string;
  /** Identity of the rollup validator rooms are delegated to. */
  validator: PublicKey;
}

/** Devnet on MagicBlock's public rollup. */
export const DEVNET: Cluster = {
  name: "devnet",
  baseRpc: "https://rpc.magicblock.app/devnet",
  erRpc: "https://devnet-as.magicblock.app",
  erWs: "wss://devnet-as.magicblock.app",
  validator: new PublicKey("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57"),
};

/**
 * Devnet on MagicBlock's TEE rollup (Private Ephemeral Rollup). Reads need an auth token
 * signed by the reader's key; see `teeConnection` in the app.
 */
export const DEVNET_TEE: Cluster = {
  name: "devnet",
  baseRpc: "https://rpc.magicblock.app/devnet",
  erRpc: "https://devnet-tee.magicblock.app",
  erWs: "wss://devnet-tee.magicblock.app",
  validator: new PublicKey("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo"),
};
