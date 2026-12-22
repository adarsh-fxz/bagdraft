import Link from "next/link";

import { WalletButton } from "./wallet/wallet-button";

const LINKS = [
  { href: "/play", label: "Rooms" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/stats", label: "Stats" },
];

/** The bar on top of the reading pages. */
export function SiteHeader() {
  return (
    <header className="mx-auto flex min-h-20 max-w-6xl flex-wrap items-center gap-x-8 gap-y-1 px-5 py-4">
      <Link href="/" className="text-xl font-extrabold tracking-wide [font-stretch:118%]">
        BAGDRAFT
      </Link>
      <nav className="flex gap-6 text-sm font-semibold text-mute max-sm:order-last max-sm:w-full">
        {LINKS.map(({ href, label }) => (
          <Link key={href} href={href} className="py-1.5 whitespace-nowrap hover:text-chalk">
            {label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto">
        <WalletButton />
      </div>
    </header>
  );
}
