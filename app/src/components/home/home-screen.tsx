"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { TopBar } from "@/components/game/top-bar";
import { Button, buttonStyle } from "@/components/ui/button";
import { XLink } from "@/components/ui/x-link";
import { useOpenRoom } from "@/hooks/use-open-room";
import { PRIZES } from "@/lib/rooms";
import { PORTRAIT_QUERY } from "@/scene/layout";
import { EMPTY_SCENE } from "@/scene/model";
import { Scene } from "@/scene/scene";

import { HowPanel } from "./how-panel";

/** Art of the draft, fetched while the visitor reads, so that a room opens without a wait. */
const NEXT_ART = [
  { href: "/scene/tree.webp", media: `not all and ${PORTRAIT_QUERY}` },
  { href: "/scene/tree-portrait.webp", media: PORTRAIT_QUERY },
  { href: "/scene/ornaments.webp" },
  { href: "/scene/sleds.webp" },
  { href: "/scene/sled-front.webp" },
];

export function HomeScreen() {
  const { playNow, opening, notice, error } = useOpenRoom();
  const [explaining, setExplaining] = useState(false);
  const closeHow = useCallback(() => setExplaining(false), []);

  return (
    <Scene model={EMPTY_SCENE}>
      {NEXT_ART.map((art) => (
        <link key={art.href} rel="prefetch" as="image" {...art} />
      ))}
      <TopBar>
        <button
          type="button"
          onClick={() => setExplaining(true)}
          className="px-3 text-base font-semibold hover:text-gold portrait:hidden"
        >
          How it works
        </button>
        <Link
          href="/stats"
          className="px-3 text-base font-semibold hover:text-gold portrait:hidden"
        >
          Stats
        </Link>
      </TopBar>
      <main className="scene-stage">
        <section className="absolute top-50 left-20 w-145 portrait:inset-x-5 portrait:top-21 portrait:w-auto">
          <h1 className="font-display text-[calc(var(--u)*10.4)] leading-[0.96]! font-extrabold portrait:text-[calc(var(--u)*5.6)]">
            Fill your bag.
          </h1>
          <p className="mt-6 w-115 text-[calc(var(--u)*2.2)] leading-snug text-pretty text-[#dce6f0] portrait:mt-3 portrait:w-auto portrait:text-[calc(var(--u)*1.7)]">
            Pick three real tokens off the tree, then race five rivals on live prices. The best bag
            takes {PRIZES.winner}.
          </p>
          <div className="mt-9 flex gap-3.5 portrait:mt-5 portrait:gap-2.5">
            <Button
              size="lg"
              onClick={playNow}
              disabled={opening}
              className="portrait:h-14 portrait:px-7"
            >
              {opening ? "Opening your room…" : "Play now"}
            </Button>
            <Link
              href="/play"
              className={`${buttonStyle("quiet", "lg")} portrait:h-14 portrait:px-4 portrait:text-base`}
            >
              Play with friends
            </Link>
          </div>
          <p aria-live="polite" className="mt-4 text-base text-[#c5d3e1] portrait:text-sm">
            {error ? (
              <span className="text-loss">{error}</span>
            ) : (
              (notice ?? "Free to play. No wallet? Use a guest one.")
            )}
          </p>
          <button
            type="button"
            onClick={() => setExplaining(true)}
            className="mt-3 hidden text-sm font-semibold underline underline-offset-4 portrait:block"
          >
            How it works
          </button>
        </section>
        {explaining && <HowPanel onClose={closeHow} />}
      </main>
      <XLink className="absolute right-10 bottom-8 portrait:right-4 portrait:bottom-5" />
    </Scene>
  );
}
