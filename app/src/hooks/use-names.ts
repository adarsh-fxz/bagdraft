"use client";

import type { PublicKey } from "@solana/web3.js";
import { useEffect } from "react";

import type { Names } from "@/lib/format";
import { loadNames, useNameBook } from "@/lib/name-book";

/** Someone in the room may pick a name while it is on screen. */
const REFRESH_MS = 30_000;

/** Usernames of these wallets, filled in as they arrive. */
export function useNames(wallets: readonly PublicKey[]): Names {
  const names = useNameBook((state) => state.names);
  const list = wallets.map((wallet) => wallet.toBase58()).join();

  useEffect(() => {
    if (!list) return;
    const load = () => {
      if (!document.hidden) void loadNames(list.split(","));
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [list]);

  return names;
}
