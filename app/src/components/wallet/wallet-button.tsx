"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

import { PersonIcon } from "@/components/ui/icons";
import { useBalances } from "@/hooks/use-balances";
import { useDismiss } from "@/hooks/use-dismiss";
import { useNow } from "@/hooks/use-now";
import { useAskingPlayer } from "@/lib/ask-player";
import { shortKey, usd } from "@/lib/format";
import type { Balances } from "@/lib/funds";
import { type Player, sessionLive, useWallet } from "@/lib/wallet";

import { WalletMenu } from "./wallet-menu";

interface WalletButtonProps {
  /** The player holds a seat, so the wallet cannot be switched now. */
  playing?: boolean;
  /** Leaves out the address on a phone, where the bar has other things to show. */
  short?: boolean;
}

/** "Connect wallet", and once connected the wallet's address. Opens the wallet menu. */
export function WalletButton({ playing = false, short = false }: WalletButtonProps) {
  const { player, ready, status, error, load } = useWallet();
  const { balances, refresh } = useBalances(player?.authority ?? null);
  const now = useNow(15_000);
  const [open, setOpen] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = useCallback(() => setOpen(false), []);

  useEffect(load, [load]);
  useDismiss(area, open, close);
  // A wallet error needs a place to try again: the connect dialog if it is open, or the menu.
  useEffect(() => {
    if (error && !useAskingPlayer.getState().asking) setOpen(true);
  }, [error]);

  if (!ready) return <div className="h-11 w-32 rounded-full bg-board" aria-hidden />;

  const expired = player !== null && !sessionLive(player, now);

  return (
    <div ref={area} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={menuId}
        className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap ring-1 ring-line transition-colors max-sm:px-3.5 ${
          expired ? "bg-gold text-ink" : "bg-board hover:bg-board-raised"
        }`}
      >
        {status ? (
          "Connecting…"
        ) : expired ? (
          "Renew session"
        ) : player ? (
          <Identity player={player} balances={balances} short={short} />
        ) : (
          <span>
            Connect<span className="portrait:hidden"> wallet</span>
          </span>
        )}
      </button>
      {open && (
        <WalletMenu
          id={menuId}
          player={player}
          balances={balances}
          expired={expired}
          now={now}
          playing={playing}
          refresh={refresh}
          onClose={close}
        />
      )}
    </div>
  );
}

interface IdentityProps {
  player: Player;
  balances: Balances | null;
  short: boolean;
}

/** Who is connected. A phone or a small window has room for either the name or the address. */
function Identity({ player, balances, short }: IdentityProps) {
  const linked = useWallet((state) => state.linked);
  const name = linked ? (balances ? usd(balances.tokens) : "…") : "Guest";

  return (
    <>
      {linked ? (
        <img src={linked.wallet.icon} alt="" className="size-5 rounded-sm" />
      ) : (
        <PersonIcon className={`size-4.5 ${short ? "portrait:hidden" : ""}`} />
      )}
      <span className={`tabular not-portrait:max-[52rem]:hidden ${short ? "" : "portrait:hidden"}`}>
        {name}
      </span>
      <span
        className={`font-medium text-mute ${short ? "portrait:hidden" : "portrait:text-chalk"}`}
      >
        {shortKey(player.authority)}
      </span>
    </>
  );
}
