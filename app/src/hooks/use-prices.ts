"use client";

import { catalogFeed, decodeFeed } from "@bagdraft/sdk";
import { useEffect, useMemo, useState } from "react";

import { useRollup } from "@/lib/rollup";

const POLL_MS = 1_000;

/**
 * Raw oracle prices for a list of catalog indices, read from the rollup where the
 * feeds are live. `null` while a feed has not loaded.
 */
export function usePrices(tokens: readonly number[], enabled = true): (bigint | null)[] {
  const er = useRollup((state) => state.er);
  const key = tokens.join(",");
  const feeds = useMemo(
    () => (key ? key.split(",").map((token) => catalogFeed(Number(token))) : []),
    [key],
  );
  const [prices, setPrices] = useState<(bigint | null)[]>(() => tokens.map(() => null));

  useEffect(() => {
    if (!enabled || !er || feeds.length === 0) return;
    let cancelled = false;
    const refresh = async () => {
      try {
        const accounts = await er.getMultipleAccountsInfo(feeds);
        if (cancelled) return;
        setPrices(accounts.map((account) => (account ? decodeFeed(account.data).raw : null)));
      } catch {
        // Keep the last prices; the next poll retries.
      }
    };
    void refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [feeds, enabled, er]);

  return prices;
}
