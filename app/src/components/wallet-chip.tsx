"use client";

import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useEffect, useState } from "react";

import { useBalances } from "@/hooks/use-balances";
import { explorerAccount } from "@/lib/chain";
import { shortKey, usd } from "@/lib/format";
import { useWallet } from "@/lib/wallet";

/** The player's in-browser key, its balances, and a one-click top-up of test funds. */
export function WalletChip() {
  const { keypair, load } = useWallet();
  const { balances, refresh } = useBalances(keypair?.publicKey ?? null);
  const [funding, setFunding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(load, [load]);

  if (!keypair) return <div className="h-9 w-48" aria-hidden />;

  const needsFunds =
    balances !== null && (balances.lamports < 0.01 * LAMPORTS_PER_SOL || balances.tokens === 0n);

  const fund = async () => {
    setFunding(true);
    setMessage(null);
    try {
      const response = await fetch("/api/faucet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: keypair.publicKey.toBase58() }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) setMessage(body.error ?? "The faucet is unavailable.");
      await refresh();
    } finally {
      setFunding(false);
    }
  };

  return (
    <div className="flex items-center gap-3 text-sm">
      {message && <span className="text-loss">{message}</span>}
      {needsFunds && (
        <button
          type="button"
          onClick={fund}
          disabled={funding}
          className="rounded-sm bg-gold px-3 py-1.5 font-semibold text-navy disabled:opacity-60"
        >
          {funding ? "Sending test funds…" : "Get test funds"}
        </button>
      )}
      <a
        href={explorerAccount(keypair.publicKey)}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 rounded-sm border border-line px-3 py-1.5 hover:border-mute"
        title="Your in-browser devnet key. It holds test funds only."
      >
        <span className="tabular font-semibold">{balances ? usd(balances.tokens) : "…"}</span>
        <span className="text-mute">{shortKey(keypair.publicKey)}</span>
      </a>
    </div>
  );
}
