import { PublicKey } from "@solana/web3.js";

import idl from "./idl/bagdraft.json";

export const PROGRAM_ID = new PublicKey(idl.address);

/** Hydra's ephemeral program: room cranks live on the rollup under it. */
export const HYDRA_EPHEMERAL_PROGRAM_ID = new PublicKey(
  "eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf",
);
export const DELEGATION_PROGRAM_ID = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");

export const SEATS = 6;
export const ROUNDS = 3;
export const PACK_SIZE = SEATS * ROUNDS;
/** Marks an empty pick or seat in room arrays. */
export const EMPTY = 255;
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

export const DEVNET: Cluster = {
  name: "devnet",
  baseRpc: "https://rpc.magicblock.app/devnet",
  erRpc: "https://devnet-as.magicblock.app",
  erWs: "wss://devnet-as.magicblock.app",
  validator: new PublicKey("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57"),
};
