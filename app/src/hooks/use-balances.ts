"use client";

import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import type { PublicKey } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";

import { MINT, baseConnection } from "@/lib/chain";

const POLL_MS = 5_000;

export interface Balances {
  lamports: number;
  /** Test stablecoin in base units. */
  tokens: bigint;
}

/** SOL and test-stablecoin balances of `owner` on Solana. */
export function useBalances(owner: PublicKey | null) {
  const [state, setState] = useState<{ owner: string; balances: Balances } | null>(null);
  const address = owner?.toBase58() ?? null;

  const refresh = useCallback(async () => {
    if (!owner) return;
    const tokenAccount = getAssociatedTokenAddressSync(MINT, owner);
    const [lamports, token] = await Promise.all([
      baseConnection.getBalance(owner),
      baseConnection.getTokenAccountBalance(tokenAccount).catch(() => null),
    ]);
    setState({
      owner: owner.toBase58(),
      balances: { lamports, tokens: BigInt(token?.value.amount ?? 0) },
    });
  }, [owner]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  // Never show one owner's balances under another's address while a refresh is in flight.
  const balances = state && state.owner === address ? state.balances : null;
  return { balances, refresh };
}
