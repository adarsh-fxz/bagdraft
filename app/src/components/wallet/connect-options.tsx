"use client";

import type { Wallet } from "@wallet-standard/base";

import { PersonIcon } from "@/components/ui/icons";
import { useInstalledWallets } from "@/hooks/use-installed-wallets";
import { useWallet } from "@/lib/wallet";

const OPTION =
  "flex min-h-12 w-full items-center gap-3 rounded-xl bg-board-raised px-4 py-2 text-left text-base font-semibold transition-colors not-disabled:hover:bg-line disabled:text-mute";

/** The guest wallet and every wallet in this browser, with the progress of connecting. */
export function ConnectOptions({ onGuest }: { onGuest: () => void }) {
  const { status, error, connect } = useWallet();
  const wallets = useInstalledWallets();

  return (
    <>
      <button type="button" onClick={onGuest} className={`mt-4 ${OPTION}`}>
        <PersonIcon className="size-6" />
        <span>
          Guest wallet
          <span className="block text-sm font-normal text-mute">
            Temporary, with free test dollars
          </span>
        </span>
      </button>
      <p className="mt-5 text-sm text-pretty text-mute">
        Or use your own and pick a username. The wallet approves once, then you play for an hour
        without popups.
      </p>
      <ul className="mt-3 flex flex-col gap-2">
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
      {status && (
        <p aria-live="polite" className="mt-4 text-sm text-gold">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-loss">
          {error}
        </p>
      )}
    </>
  );
}

interface WalletOptionProps {
  wallet: Wallet;
  disabled: boolean;
  onChoose: () => void;
}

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
