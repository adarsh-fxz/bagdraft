import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";

/** Reading pages: rooms, rules and stats. The game screens bring their own top bar. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-night min-h-dvh pb-16">
      <SiteHeader />
      {children}
    </div>
  );
}
