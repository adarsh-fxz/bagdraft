"use client";

import type { PublicKey } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";

import { type Balances, fetchBalances } from "@/lib/funds";

const POLL_MS = 5_000;

/** Balances of `owner`, kept fresh. */
export function useBalances(owner: PublicKey | null) {
  const [state, setState] = useState<{ owner: string; balances: Balances } | null>(null);
  const address = owner?.toBase58() ?? null;

  const refresh = useCallback(async () => {
    if (!owner) return;
    try {
      const balances = await fetchBalances(owner);
      setState({ owner: owner.toBase58(), balances });
    } catch {
      // Keep the last balances; the next poll retries.
    }
  }, [owner]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  // Never show one owner's balances under another's address while a refresh is in flight.
  const balances = state && state.owner === address ? state.balances : null;
  return { balances, refresh };
}
