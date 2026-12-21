"use client";

import { Keypair } from "@solana/web3.js";
import { create } from "zustand";

const STORAGE_KEY = "bagdraft.player-key";

/**
 * The player's in-browser key. It signs every transaction directly, so drafting needs
 * no wallet extension and no popups. Devnet only: it holds test funds.
 */
function loadOrCreate(): Keypair {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(stored) as number[]));
    } catch {
      // A corrupt key is replaced below.
    }
  }
  const keypair = Keypair.generate();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(keypair.secretKey)));
  return keypair;
}

interface WalletState {
  keypair: Keypair | null;
  /** Creates or restores the key. Call from an effect; it needs `window`. */
  load: () => void;
}

export const useWallet = create<WalletState>((set, get) => ({
  keypair: null,
  load: () => {
    if (!get().keypair) set({ keypair: loadOrCreate() });
  },
}));
