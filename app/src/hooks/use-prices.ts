"use client";

import { catalogFeed, decodeFeed } from "@bagdraft/sdk";
import { useEffect, useState } from "react";

import { useRollup } from "@/lib/rollup";

const POLL_MS = 1_000;

/**
 * Raw oracle price per pack slot, read from the rollup where the feeds are live. Empty
 * until the first answer; `null` where a feed is missing.
 */
export function usePrices(pack: readonly number[] | null, enabled: boolean): (bigint | null)[] {
  const er = useRollup((state) => state.er);
  const key = pack?.join(",") ?? "";
  const [prices, setPrices] = useState<(bigint | null)[]>([]);

  useEffect(() => {
    if (!enabled || !er || !key) return;
    const feeds = key.split(",").map((token) => catalogFeed(Number(token)));
    let cancelled = false;
    let loading = false;
    const refresh = async () => {
      if (loading) return;
      loading = true;
      try {
        const accounts = await er.getMultipleAccountsInfo(feeds);
        if (cancelled) return;
        setPrices(accounts.map((account) => (account ? decodeFeed(account.data).raw : null)));
      } catch {
        // Keep the last prices; the next poll retries.
      } finally {
        loading = false;
      }
    };
    void refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [key, enabled, er]);

  return prices;
}
