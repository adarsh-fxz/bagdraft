"use client";

import type { Wallet } from "@wallet-standard/base";
import { useEffect, useState } from "react";

import { installedWallets, onWalletsChanged } from "@/lib/standard-wallet";

/** Solana wallets in this browser, including ones that register after the page loads. */
export function useInstalledWallets(): readonly Wallet[] {
  const [wallets, setWallets] = useState<readonly Wallet[]>([]);
  useEffect(() => {
    const update = () => setWallets(installedWallets());
    update();
    return onWalletsChanged(update);
  }, []);
  return wallets;
}
