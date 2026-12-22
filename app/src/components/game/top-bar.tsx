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
  /** The player holds a seat, so the wallet cannot be switched now. */
  playing?: boolean;
  /** What a phone shows of the wallet, next to the controls passed as children. */
  phoneWallet?: "address" | "name" | "none";
  onLight?: boolean;
}

/** The bar on top of every game screen. */
export function TopBar({
  children,
  playing,
  phoneWallet = "address",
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
      <div className={phoneWallet === "none" ? "portrait:hidden" : ""}>
        <WalletButton playing={playing} short={phoneWallet === "name"} />
      </div>
    </header>
  );
}
