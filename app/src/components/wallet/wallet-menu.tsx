"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { PersonIcon } from "@/components/ui/icons";
import { useAction } from "@/hooks/use-action";
import { useCopy } from "@/hooks/use-copy";
import { explorerAccount } from "@/lib/chain";
import { shortKey, usd } from "@/lib/format";
import { type Balances, SOL_NEEDS, ensureFunds, requestFunds } from "@/lib/funds";
import { type Player, SESSION_SECONDS, useWallet } from "@/lib/wallet";

import { ConnectOptions } from "./connect-options";
import { UsernameForm } from "./username-form";

const TEXT_BUTTON =
  "text-mute underline decoration-line underline-offset-4 hover:text-chalk disabled:no-underline";
const NO_FUNDS = "The test funds did not arrive. Try again.";

interface WalletMenuProps {
  id: string;
  player: Player | null;
  /** Null for a connected wallet that can still pick one. */
  username: string | null | undefined;
  balances: Balances | null;
  expired: boolean;
  now: number;
  /** Holding a seat, which ties the player to this wallet until the race is over. */
  playing: boolean;
  /** Reads the balances again. */
  refresh: () => Promise<void>;
  onClose: () => void;
}

export function WalletMenu(props: WalletMenuProps) {
  const { id, player, username, balances, refresh, ...rest } = props;
  const linked = useWallet((state) => state.linked);
  const { busy, error, run } = useAction<"fund">();
  const latestRefresh = useRef(refresh);
  useEffect(() => {
    latestRefresh.current = refresh;
  }, [refresh]);

  const connectGuest = () =>
    run(
      "fund",
      async () => {
        const { burner, playAsGuest } = useWallet.getState();
        playAsGuest();
        if (burner) await ensureFunds(burner.publicKey, 1n);
        await latestRefresh.current();
      },
      NO_FUNDS,
    );

  const topUp = (owner: Player) =>
    run(
      "fund",
      async () => {
        await requestFunds(owner.authority);
        await latestRefresh.current();
      },
      NO_FUNDS,
    );

  return (
    <div
      id={id}
      className="absolute top-full right-0 z-30 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-board p-5 text-sm shadow-panel ring-1 ring-line"
    >
      {player ? (
        <>
          <Connected player={player} username={username} {...rest} />
          {linked && username === null && (
            <UsernameForm player={player} walletName={linked.wallet.name} />
          )}
          <Funds
            owner={player}
            balances={balances}
            arriving={busy !== null}
            onTopUp={() => void topUp(player)}
          />
        </>
      ) : (
        <>
          <p className="text-base font-bold">Connect a wallet</p>
          <ConnectOptions onGuest={() => void connectGuest()} />
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 text-loss">
          {error}
        </p>
      )}
    </div>
  );
}

type ConnectedProps = Pick<
  WalletMenuProps,
  "username" | "expired" | "now" | "playing" | "onClose"
> & { player: Player };

function Connected({ player, username, expired, now, playing, onClose }: ConnectedProps) {
  const { linked, status, error, renew, disconnect } = useWallet();
  const secondsLeft = Math.min(SESSION_SECONDS, (player.sessionEnds ?? now) - now);
  const minutesLeft = Math.max(1, Math.ceil(secondsLeft / 60));

  return (
    <>
      <div className="flex items-center gap-3">
        {linked ? (
          <img
            src={linked.wallet.icon}
            alt={username ? linked.wallet.name : ""}
            className="size-9 rounded-lg"
          />
        ) : (
          <span className="grid size-9 place-items-center rounded-lg bg-board-raised">
            <PersonIcon />
          </span>
        )}
        <div>
          <p className="text-base font-bold">
            {linked ? (username ?? linked.wallet.name) : "Guest wallet"}
          </p>
          <p className="text-mute">
            {!linked
              ? "Temporary, kept in this browser"
              : expired
                ? "Session ended"
                : `No popups for ${minutesLeft} more min`}
          </p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        {linked && (
          <Button
            size="sm"
            variant={expired ? "primary" : "raised"}
            className="flex-1 px-2!"
            disabled={status !== null}
            onClick={() => void renew()}
          >
            Renew session
          </Button>
        )}
        <Button
          size="sm"
          variant="raised"
          className="flex-1 px-2!"
          disabled={status !== null || playing}
          onClick={() => {
            disconnect();
            onClose();
          }}
        >
          Disconnect
        </Button>
      </div>
      {playing && (
        <p className="mt-3 text-mute">
          You hold a sled in this room. Switch wallets after the race.
        </p>
      )}
      {status && (
        <p aria-live="polite" className="mt-4 text-gold">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-loss">
          {error}
        </p>
      )}
    </>
  );
}

interface FundsProps {
  owner: Player;
  balances: Balances | null;
  arriving: boolean;
  onTopUp: () => void;
}

function Funds({ owner, balances, arriving, onTopUp }: FundsProps) {
  const { copied, copy } = useCopy();
  const address = owner.authority;
  const low =
    balances !== null && (balances.lamports < SOL_NEEDS.play.floor || balances.tokens === 0n);

  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="flex justify-between gap-4">
        <span className="text-mute">Balance</span>
        <span aria-live="polite" className="tabular font-semibold">
          {arriving
            ? "Sending test dollars…"
            : balances
              ? `${usd(balances.tokens)} test dollars`
              : "Loading…"}
        </span>
      </p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        <button type="button" onClick={() => copy(address.toBase58())} className={TEXT_BUTTON}>
          {copied ? "Copied" : `Copy ${shortKey(address)}`}
        </button>
        <a href={explorerAccount(address)} target="_blank" rel="noreferrer" className={TEXT_BUTTON}>
          Explorer
        </a>
        {low && !arriving && (
          <button type="button" onClick={onTopUp} className={TEXT_BUTTON}>
            Get test funds
          </button>
        )}
      </div>
    </div>
  );
}
