"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useBalances } from "@/hooks/use-balances";
import { useDismiss } from "@/hooks/use-dismiss";
import { useNow } from "@/hooks/use-now";
import { shortKey, usd } from "@/lib/format";
import { sessionLive, useWallet } from "@/lib/wallet";

import { WalletMenu } from "./wallet-menu";

interface WalletButtonProps {
  /** Why the wallet cannot be switched right now, such as holding a seat in a race. */
  locked?: string | null;
}

/**
 * "Connect wallet" for guests; the linked wallet and its balance once connected. Guests
 * play with a key kept in this browser, so connecting is never required.
 */
export function WalletButton({ locked = null }: WalletButtonProps) {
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
          locked={locked}
          onFunded={refresh}
          onClose={close}
        />
      )}
    </div>
  );
}
