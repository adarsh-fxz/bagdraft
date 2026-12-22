"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useBalances } from "@/hooks/use-balances";
import { useDismiss } from "@/hooks/use-dismiss";
import { useNow } from "@/hooks/use-now";
import { shortKey, usd } from "@/lib/format";
import { sessionLive, useWallet } from "@/lib/wallet";

import { WalletMenu } from "./wallet-menu";

/** `playing` while the player holds a seat, `finding` until we know whether they do. */
export type WalletMode = "free" | "finding" | "playing";

interface WalletButtonProps {
  mode?: WalletMode;
}

/**
 * "Connect wallet" for guests; the linked wallet and its balance once connected. Guests
 * play with a key kept in this browser, so connecting is never required. A guest who holds a
 * seat cannot switch to a wallet, so they see who they are playing as instead.
 */
export function WalletButton({ mode = "free" }: WalletButtonProps) {
  const { player, linked, status, error, load } = useWallet();
  const { balances, refresh } = useBalances(player?.authority ?? null);
  const now = useNow(15_000);
  const [open, setOpen] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = useCallback(() => setOpen(false), []);

  useEffect(load, [load]);
  useDismiss(area, open, close);
  // A wallet error needs the menu, where the player can try again.
  useEffect(() => {
    if (error) setOpen(true);
  }, [error]);

  if (!player) return <div className="h-11 w-32 rounded-full bg-board" aria-hidden />;
  if (!linked && mode === "finding") return null;
  if (!linked && mode === "playing") return <GuestLabel />;

  const expired = !sessionLive(player, now);

  return (
    <div ref={area} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={menuId}
        className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm ring-1 ring-line font-semibold whitespace-nowrap transition-colors ${
          expired ? "bg-gold text-ink" : "bg-board hover:bg-board-raised"
        }`}
      >
        {status ? (
          "Connecting…"
        ) : linked ? (
          <>
            <img src={linked.wallet.icon} alt="" className="size-5 rounded-sm" />
            {expired ? (
              "Renew session"
            ) : (
              <>
                <span className="tabular">{balances ? usd(balances.tokens) : "…"}</span>
                <span className="font-medium text-mute portrait:hidden">
                  {shortKey(player.authority)}
                </span>
              </>
            )}
          </>
        ) : (
          <>
            Connect<span className="-ml-1 portrait:hidden"> wallet</span>
          </>
        )}
      </button>
      {open && (
        <WalletMenu
          id={menuId}
          player={player}
          balances={balances}
          expired={expired}
          now={now}
          playing={mode === "playing"}
          onFunded={refresh}
          onClose={close}
        />
      )}
    </div>
  );
}

function GuestLabel() {
  return (
    <p className="flex h-11 items-center rounded-full bg-board px-4 text-sm font-semibold whitespace-nowrap text-mute max-sm:px-3.5">
      <span className="max-sm:hidden">Playing as guest</span>
      <span className="sm:hidden">Guest</span>
    </p>
  );
}
