import { getAuthToken } from "@magicblock-labs/ephemeral-rollups-sdk";
import { Connection, type Keypair } from "@solana/web3.js";
import nacl from "tweetnacl";

import type { Cluster } from "./constants";

export interface TeeAuth {
  token: string;
  /** Expiry in milliseconds since the epoch. */
  expiresAt: number;
}

/**
 * Proves control of `keypair` to the TEE rollup and returns a read token. Every RPC
 * request to the TEE carries one; private accounts stay hidden from non-members.
 */
export async function authenticateTee(cluster: Cluster, keypair: Keypair): Promise<TeeAuth> {
  const auth = await getAuthToken(cluster.erRpc, keypair.publicKey, (message) =>
    Promise.resolve(nacl.sign.detached(message, keypair.secretKey)),
  );
  const expiresAt = auth.expiresAt > 1e12 ? auth.expiresAt : auth.expiresAt * 1000;
  return { token: auth.token, expiresAt };
}

/** A rollup connection authenticated with `auth`. */
export function teeConnection(cluster: Cluster, auth: TeeAuth): Connection {
  const query = `?token=${encodeURIComponent(auth.token)}`;
  return new Connection(`${cluster.erRpc}${query}`, {
    commitment: "confirmed",
    wsEndpoint: `${cluster.erWs}${query}`,
  });
}
