import Link from "next/link";

import { WalletButton } from "./wallet/wallet-button";

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <Link
          href="/"
          className="font-display text-2xl font-black tracking-wide text-chalk"
          aria-label="BAGDRAFT home"
        >
          BAGDRAFT
        </Link>
        <nav className="flex gap-6 text-sm text-mute">
          <Link href="/play" className="hover:text-chalk">
            Rooms
          </Link>
          <Link href="/how-it-works" className="hover:text-chalk">
            How it works
          </Link>
          <Link href="/stats" className="hover:text-chalk">
            Stats
          </Link>
        </nav>
        <div className="ml-auto">
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
