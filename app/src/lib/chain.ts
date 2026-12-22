import { BagdraftClient, DEVNET_TEE, sendInstructions } from "@bagdraft/sdk";
import deployment from "@bagdraft/sdk/deployments/devnet.json";
import { Connection, type Keypair, PublicKey, type TransactionInstruction } from "@solana/web3.js";

/** Rooms run on MagicBlock's TEE rollup, which keeps sealed captains private. */
export const cluster = DEVNET_TEE;

export const baseConnection = new Connection(
  process.env.NEXT_PUBLIC_BASE_RPC || cluster.baseRpc,
  "confirmed",
);

/**
 * Client for Solana reads and for building instructions. Rollup reads need an
 * authenticated connection; see `useRollup`.
 */
export const client = new BagdraftClient(
  baseConnection,
  new Connection(cluster.erRpc, "confirmed"),
  cluster,
);

export const MINT = new PublicKey(deployment.mint);
export const TOKEN_DECIMALS = 6;
/** Rooms before this one were drafted from an older token list and are not shown. */
export const FIRST_ROOM = BigInt(deployment.firstRoom);

export type Layer = "base" | "er";

/** Signs with the player's key and sends to Solana or to the given rollup connection. */
export function sendTo(
  connection: Connection,
  instructions: TransactionInstruction[],
  signer: Keypair,
): Promise<string> {
  return sendInstructions(connection, instructions, [signer]);
}

export function sendBase(instructions: TransactionInstruction[], signer: Keypair) {
  return sendTo(baseConnection, instructions, signer);
}

export function explorerAccount(address: PublicKey): string {
  return `https://explorer.solana.com/address/${address.toBase58()}?cluster=devnet`;
}
