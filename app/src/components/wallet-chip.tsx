"use client";

import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import type { Wallet } from "@wallet-standard/base";
import { useEffect, useRef, useState } from "react";

import { useBalances } from "@/hooks/use-balances";
import { useNow } from "@/hooks/use-now";
import { explorerAccount } from "@/lib/chain";
import { shortKey, usd } from "@/lib/format";
import { installedWallets, onWalletsChanged } from "@/lib/standard-wallet";
import { sessionLive, useWallet } from "@/lib/wallet";

/** Wallet extensions installed in this browser, including ones that register late. */
function useInstalledWallets(): readonly Wallet[] {
  const [wallets, setWallets] = useState<readonly Wallet[]>([]);
  useEffect(() => {
    const update = () => setWallets(installedWallets());
    update();
    return onWalletsChanged(update);
  }, []);
  return wallets;
}

/**
 * Who is playing, their balances, and test funds on request. Players start on an
 * in-browser key; linking a wallet swaps in the wallet plus a 1-hour session key.
 */
export function WalletChip() {
  const { player, linked, status, error, load, connect, renew, disconnect } = useWallet();
  const { balances, refresh } = useBalances(player?.authority ?? null);
  const wallets = useInstalledWallets();
  const now = useNow(15_000);
  const [menuOpen, setMenuOpen] = useState(false);
  const [funding, setFunding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(load, [load]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !menu.current?.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menuOpen]);

  if (!player) return <div className="h-9 w-48" aria-hidden />;

  const needsFunds =
    balances !== null && (balances.lamports < 0.01 * LAMPORTS_PER_SOL || balances.tokens === 0n);
  const expired = !sessionLive(player, now);
  const minutesLeft =
    player.sessionEnds === null ? null : Math.max(0, Math.ceil((player.sessionEnds - now) / 60));

  const fund = async () => {
    setFunding(true);
    setMessage(null);
    try {
      const response = await fetch("/api/faucet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: player.authority.toBase58() }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) setMessage(body.error ?? "The faucet is unavailable.");
      await refresh();
    } finally {
      setFunding(false);
    }
  };

  const choose = (wallet: Wallet) => {
    setMenuOpen(false);
    void connect(wallet);
  };

  const notice = status ?? error ?? message;

  return (
    <div className="flex items-center gap-3 text-sm">
      {notice && (
        <span aria-live="polite" className={status ? "text-mute" : "text-loss"}>
          {notice}
        </span>
      )}
      {!status && expired && (
        <button
          type="button"
          onClick={() => void renew()}
          className="rounded-sm bg-gold px-3 py-1.5 font-semibold text-navy"
        >
          Renew session
        </button>
      )}
      {!status && !expired && needsFunds && (
        <button
          type="button"
          onClick={fund}
          disabled={funding}
          className="rounded-sm bg-gold px-3 py-1.5 font-semibold text-navy disabled:opacity-60"
        >
          {funding ? "Sending test funds…" : "Get test funds"}
        </button>
      )}

      <div ref={menu} className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-haspopup="true"
          disabled={status !== null}
          className="flex items-center gap-2 rounded-sm border border-line px-3 py-1.5 hover:border-mute disabled:opacity-60"
        >
          {linked && <img src={linked.wallet.icon} alt="" className="size-4" />}
          <span className="tabular font-semibold">{balances ? usd(balances.tokens) : "…"}</span>
          <span className="text-mute">{shortKey(player.authority)}</span>
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-full z-20 mt-2 w-72 rounded-sm border border-line bg-board p-4 shadow-lg shadow-navy">
            {linked ? (
              <>
                <p className="font-semibold">Playing with {linked.wallet.name}</p>
                <p className="mt-1 text-mute">
                  {expired
                    ? "Your session ended. Renew it to keep picking."
                    : `A session key picks for you without popups for ${minutesLeft} more min.`}
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold">Playing with an in-browser key</p>
                <p className="mt-1 text-mute">
                  It holds devnet test funds only. Use a wallet instead and approve one 1-hour
                  session, so picks still need no popups.
                </p>
              </>
            )}

            <ul className="mt-3 flex flex-col gap-1">
              {!linked &&
                wallets.map((wallet) => (
                  <li key={wallet.name}>
                    <button
                      type="button"
                      onClick={() => choose(wallet)}
                      className="flex w-full items-center gap-3 rounded-sm bg-board-raised px-3 py-2 text-left hover:bg-line"
                    >
                      <img src={wallet.icon} alt="" className="size-5" />
                      <span>Use {wallet.name}</span>
                    </button>
                  </li>
                ))}
              {!linked && wallets.length === 0 && (
                <li className="text-mute">
                  No Solana wallet found in this browser. Install{" "}
                  <a
                    href="https://phantom.com"
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    Phantom
                  </a>{" "}
                  or{" "}
                  <a
                    href="https://backpack.app"
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    Backpack
                  </a>
                  , or keep playing as you are.
                </li>
              )}
              {linked && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      disconnect();
                    }}
                    className="w-full rounded-sm bg-board-raised px-3 py-2 text-left hover:bg-line"
                  >
                    Switch to the in-browser key
                  </button>
                </li>
              )}
              <li>
                <a
                  href={explorerAccount(player.authority)}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-sm px-3 py-2 text-mute hover:text-chalk"
                >
                  View on Solana Explorer
                </a>
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
