"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { PersonIcon } from "@/components/ui/icons";
import { useBalances } from "@/hooks/use-balances";
import { useDismiss } from "@/hooks/use-dismiss";
import { useNames } from "@/hooks/use-names";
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

/** "Connect wallet", and once connected who is playing. Opens the wallet menu. */
export function WalletButton({ playing = false, short = false }: WalletButtonProps) {
  const { player, ready, status, error, load } = useWallet();
  const { balances, refresh } = useBalances(player?.authority ?? null);
  const username = useUsername(player);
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
          <Identity player={player} username={username} balances={balances} short={short} />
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
          username={username}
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

/** The connected wallet's username, null if it has none, undefined while that is unknown. */
function useUsername(player: Player | null): string | null | undefined {
  const wallet = player?.kind === "wallet" ? player.authority : null;
  const names = useNames(useMemo(() => (wallet ? [wallet] : []), [wallet]));
  return wallet ? names.get(wallet.toBase58()) : undefined;
}

interface IdentityProps {
  player: Player;
  username: string | null | undefined;
  balances: Balances | null;
  short: boolean;
}

/** Who is connected. A phone or a small window has room for one of the two parts. */
function Identity({ player, username, balances, short }: IdentityProps) {
  const linked = useWallet((state) => state.linked);
  const kind = linked ? (balances ? usd(balances.tokens) : "…") : "Guest";

  return (
    <>
      {linked ? (
        <img src={linked.wallet.icon} alt="" className="size-5 rounded-sm" />
      ) : (
        <PersonIcon className={`size-4.5 ${short ? "portrait:hidden" : ""}`} />
      )}
      <span className={`tabular not-portrait:max-[52rem]:hidden ${short ? "" : "portrait:hidden"}`}>
        {kind}
      </span>
      <span
        className={`font-medium ${short ? "portrait:hidden" : "portrait:text-chalk"} ${
          username ? "text-chalk" : username === null ? "text-gold!" : "text-mute"
        }`}
      >
        {username ?? (username === null ? "Pick a username" : shortKey(player.authority))}
      </span>
    </>
  );
}
