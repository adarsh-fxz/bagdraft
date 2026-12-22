"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { useSound } from "@/audio/store";
import { SpeakerIcon } from "@/components/ui/icons";
import { WalletButton } from "@/components/wallet/wallet-button";

export const ROUND_BUTTON =
  "grid size-11 shrink-0 place-items-center rounded-full bg-board ring-1 ring-line transition-colors hover:bg-board-raised";

export function SoundButton() {
  const on = useSound((state) => state.on);
  const toggle = useSound((state) => state.toggleSound);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      className={ROUND_BUTTON}
    >
      <SpeakerIcon on={on} />
    </button>
  );
}

interface TopBarProps {
  children?: ReactNode;
  /** Why the wallet cannot be switched right now. */
  walletLocked?: string | null;
  /** Leaves room on a phone for the controls passed as children. */
  crowded?: boolean;
  onLight?: boolean;
}

/** The bar on top of every game screen. */
export function TopBar({
  children,
  walletLocked = null,
  crowded = false,
  onLight = false,
}: TopBarProps) {
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex h-22 items-center gap-3 px-10 portrait:h-17 portrait:gap-2 portrait:px-4">
      <Link
        href="/"
        className={`mr-auto text-xl font-extrabold tracking-wide [font-stretch:118%] portrait:text-lg ${
          onLight ? "text-ink" : ""
        }`}
      >
        BAGDRAFT
      </Link>
      {children}
      <SoundButton />
      <div className={crowded ? "portrait:hidden" : ""}>
        <WalletButton locked={walletLocked} />
      </div>
    </header>
  );
}
