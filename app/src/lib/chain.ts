import { BagdraftClient, DEVNET, sendInstructions, type RoomSnapshot } from "@bagdraft/sdk";
import deployment from "@bagdraft/sdk/deployments/devnet.json";
import { Connection, type Keypair, PublicKey, type TransactionInstruction } from "@solana/web3.js";

export const cluster = DEVNET;

export const baseConnection = new Connection(
  process.env.NEXT_PUBLIC_BASE_RPC || cluster.baseRpc,
  "confirmed",
);

export const erConnection = new Connection(cluster.erRpc, {
  commitment: "confirmed",
  wsEndpoint: cluster.erWs,
});

export const client = new BagdraftClient(baseConnection, erConnection, cluster);

export const MINT = new PublicKey(deployment.mint);
export const TOKEN_DECIMALS = 6;

export type Layer = "base" | "er";

/** Signs with the player's key and sends to Solana or to the rollup. */
export function send(
  layer: Layer,
  instructions: TransactionInstruction[],
  signer: Keypair,
): Promise<string> {
  return sendInstructions(layer === "base" ? baseConnection : erConnection, instructions, [signer]);
}

export function explorerTx(signature: string, layer: Layer): string {
  const custom =
    layer === "er"
      ? `cluster=custom&customUrl=${encodeURIComponent(cluster.erRpc)}`
      : "cluster=devnet";
  return `https://explorer.solana.com/tx/${signature}?${custom}`;
}

export function explorerAccount(address: PublicKey, layer: Layer = "base"): string {
  const custom =
    layer === "er"
      ? `cluster=custom&customUrl=${encodeURIComponent(cluster.erRpc)}`
      : "cluster=devnet";
  return `https://explorer.solana.com/address/${address.toBase58()}?${custom}`;
}

export type { RoomSnapshot };
