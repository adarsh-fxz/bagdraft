"use client";

import type { Wallet } from "@wallet-standard/base";

import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useCopy } from "@/hooks/use-copy";
import { useInstalledWallets } from "@/hooks/use-installed-wallets";
import { explorerAccount } from "@/lib/chain";
import { shortKey, usd } from "@/lib/format";
import { type Balances, SOL_FLOOR, requestFunds } from "@/lib/funds";
import { type Player, SESSION_SECONDS, useWallet } from "@/lib/wallet";

interface WalletMenuProps {
  id: string;
  player: Player;
  balances: Balances | null;
  expired: boolean;
  now: number;
  /** Holding a seat, which ties the player to this wallet until the race is over. */
  playing: boolean;
  onFunded: () => Promise<void>;
  onClose: () => void;
}

const TEXT_BUTTON =
  "text-mute underline decoration-line underline-offset-4 hover:text-chalk disabled:no-underline";

export function WalletMenu(props: WalletMenuProps) {
  const { id, player, balances, onFunded } = props;
  const { linked, status, error } = useWallet();
  const { busy, error: fundingError, run } = useAction<"fund">();
  const { copied, copy } = useCopy();
  const low = balances !== null && (balances.lamports < SOL_FLOOR || balances.tokens === 0n);

  const fund = () =>
    run(
      "fund",
      async () => {
        await requestFunds(player.authority);
        await onFunded();
      },
      "The test funds did not arrive. Try again.",
    );

  return (
    <div
      id={id}
      className="absolute top-full right-0 z-30 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-board p-5 text-sm shadow-panel ring-1 ring-line"
    >
      {linked ? <LinkedWallet {...props} /> : <ConnectOptions />}

      {status && (
        <p aria-live="polite" className="mt-4 text-gold">
          {status}
        </p>
      )}
      {(error ?? fundingError) && (
        <p role="alert" className="mt-4 text-loss">
          {error ?? fundingError}
        </p>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <p className="flex justify-between gap-4">
          <span className="text-mute">{linked ? "Balance" : "Guest balance"}</span>
          <span className="tabular font-semibold">
            {balances ? `${usd(balances.tokens)} test dollars` : "Loading…"}
          </span>
        </p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          <button
            type="button"
            onClick={() => copy(player.authority.toBase58())}
            className={TEXT_BUTTON}
          >
            {copied ? "Copied" : `Copy ${shortKey(player.authority)}`}
          </button>
          <a
            href={explorerAccount(player.authority)}
            target="_blank"
            rel="noreferrer"
            className={TEXT_BUTTON}
          >
            Explorer
          </a>
          {low && (
            <button type="button" onClick={fund} disabled={busy !== null} className={TEXT_BUTTON}>
              {busy ? "Sending…" : "Get test funds"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function LinkedWallet({ player, expired, now, playing, onClose }: WalletMenuProps) {
  const { linked, status, renew, disconnect } = useWallet();
  if (!linked) return null;
  const secondsLeft = Math.min(SESSION_SECONDS, (player.sessionEnds ?? now) - now);
  const minutesLeft = Math.max(1, Math.ceil(secondsLeft / 60));

  return (
    <>
      <div className="flex items-center gap-3">
        <img src={linked.wallet.icon} alt="" className="size-9 rounded-lg" />
        <div>
          <p className="text-base font-bold">{linked.wallet.name}</p>
          <p className="text-mute">
            {expired ? "Session ended" : `No popups for ${minutesLeft} more min`}
          </p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          size="sm"
          variant={expired ? "primary" : "raised"}
          className="flex-1 px-2!"
          disabled={status !== null}
          onClick={() => void renew()}
        >
          Renew session
        </Button>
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
    </>
  );
}

function ConnectOptions() {
  const { status, connect } = useWallet();
  const wallets = useInstalledWallets();

  return (
    <>
      <p className="text-base font-bold">Connect a wallet</p>
      <p className="mt-1 text-mute">
        Approve once and play for an hour without popups. You can also play as a guest.
      </p>
      <ul className="mt-4 flex flex-col gap-2">
        {wallets.map((wallet) => (
          <li key={wallet.name}>
            <WalletOption
              wallet={wallet}
              disabled={status !== null}
              onChoose={() => void connect(wallet)}
            />
          </li>
        ))}
        {wallets.length === 0 && <GetWallet />}
      </ul>
    </>
  );
}

interface WalletOptionProps {
  wallet: Wallet;
  disabled: boolean;
  onChoose: () => void;
}

const OPTION =
  "flex h-12 w-full items-center gap-3 rounded-xl bg-board-raised px-4 text-base font-semibold transition-colors not-disabled:hover:bg-line disabled:text-mute";

const WalletOption = ({ wallet, disabled, onChoose }: WalletOptionProps) => (
  <button type="button" onClick={onChoose} disabled={disabled} className={OPTION}>
    <img src={wallet.icon} alt="" className="size-6 rounded-sm" />
    {wallet.name}
  </button>
);

/** Phones have no extensions: a wallet app opens this page in its own browser instead. */
function GetWallet() {
  const phone = navigator.maxTouchPoints > 0 && /android|iphone|ipad/i.test(navigator.userAgent);
  if (phone) {
    const page = encodeURIComponent(window.location.href);
    const site = encodeURIComponent(window.location.origin);
    return (
      <li>
        <a href={`https://phantom.app/ul/browse/${page}?ref=${site}`} className={OPTION}>
          Open in Phantom
        </a>
      </li>
    );
  }
  return (
    <li className="text-mute">
      No Solana wallet found here. Install{" "}
      <a
        href="https://phantom.com/download"
        target="_blank"
        rel="noreferrer"
        className="text-chalk underline underline-offset-4"
      >
        Phantom
      </a>{" "}
      or{" "}
      <a
        href="https://backpack.app/download"
        target="_blank"
        rel="noreferrer"
        className="text-chalk underline underline-offset-4"
      >
        Backpack
      </a>
      , then reload this page.
    </li>
  );
}
