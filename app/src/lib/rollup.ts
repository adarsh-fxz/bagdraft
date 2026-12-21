"use client";

import { BagdraftClient, type TeeAuth, authenticateTee, teeConnection } from "@bagdraft/sdk";
import type { Connection, Keypair, TransactionInstruction } from "@solana/web3.js";
import { create } from "zustand";

import { type Layer, baseConnection, cluster, sendTo } from "./chain";

/** Refresh the token when less than this much of its life is left. */
const REFRESH_MARGIN_MS = 5 * 60_000;

let signingIn: Promise<void> | null = null;

const storageKey = (keypair: Keypair) => `bagdraft.tee-auth.${keypair.publicKey.toBase58()}`;

function cachedAuth(keypair: Keypair): TeeAuth | null {
  try {
    const auth = JSON.parse(
      window.localStorage.getItem(storageKey(keypair)) ?? "null",
    ) as TeeAuth | null;
    return auth && auth.expiresAt - Date.now() > REFRESH_MARGIN_MS ? auth : null;
  } catch {
    return null;
  }
}

interface RollupState {
  /** Authenticated TEE rollup connection, once the player's key has signed in. */
  er: Connection | null;
  client: BagdraftClient | null;
  error: string | null;
  connect: (keypair: Keypair) => Promise<void>;
}

/**
 * Every read from the TEE rollup carries a token proving which key is reading, so
 * private accounts stay hidden from everyone who is not a member. The player's
 * in-browser key signs the challenge; no popup is involved.
 */
export const useRollup = create<RollupState>((_set, get) => ({
  er: null,
  client: null,
  error: null,
  connect: (keypair) => {
    if (get().er) return Promise.resolve();
    signingIn ??= signIn(keypair).finally(() => {
      signingIn = null;
    });
    return signingIn;
  },
}));

async function signIn(keypair: Keypair): Promise<void> {
  try {
    let auth = cachedAuth(keypair);
    if (!auth) {
      auth = await authenticateTee(cluster, keypair);
      window.localStorage.setItem(storageKey(keypair), JSON.stringify(auth));
    }
    const er = teeConnection(cluster, auth);
    useRollup.setState({
      er,
      client: new BagdraftClient(baseConnection, er, cluster),
      error: null,
    });
  } catch {
    useRollup.setState({ error: "Could not sign in to the rollup. Reload to try again." });
  }
}

/** Sends to Solana, or to the authenticated rollup. */
export function send(
  layer: Layer,
  instructions: TransactionInstruction[],
  signer: Keypair,
): Promise<string> {
  if (layer === "base") return sendTo(baseConnection, instructions, signer);
  const { er } = useRollup.getState();
  if (!er) return Promise.reject(new Error("Still signing in to the rollup."));
  return sendTo(er, instructions, signer);
}
