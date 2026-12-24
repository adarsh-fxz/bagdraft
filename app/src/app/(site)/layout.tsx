import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";
import { XLink } from "@/components/ui/x-link";

/** Reading pages: rooms, rules and stats. The game screens bring their own top bar. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-night min-h-dvh">
      <SiteHeader />
      {children}
      {/* In the corner as on the landing page, once the window has room beside the content. */}
      <footer className="mx-auto flex max-w-6xl justify-end px-5 pb-8">
        <XLink className="xl:fixed xl:right-6 xl:bottom-8 xl:z-10 2xl:right-10" />
      </footer>
    </div>
  );
}
