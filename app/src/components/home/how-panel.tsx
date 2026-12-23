"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { useDismiss } from "@/hooks/use-dismiss";
import { PRIZES } from "@/lib/rooms";

const STEPS = [
  {
    title: "Pick three tokens",
    body: "Six players take turns. You get 10 seconds a pick, and every token can only go once.",
  },
  {
    title: "Wrap your captain",
    body: "One of your three counts double. It stays hidden from the other players until the race starts.",
  },
  {
    title: "Race for one minute",
    body: `Your sled moves with the live prices of your bag. First place takes ${PRIZES.winner}, second takes ${PRIZES.runnerUp}.`,
  },
];

export function HowPanel({ onClose }: { onClose: () => void }) {
  const panel = useRef<HTMLElement>(null);
  useDismiss(panel, true, onClose);
  useEffect(() => panel.current?.focus(), []);

  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-labelledby="how-title"
      className="absolute top-45 left-20 z-10 w-135 rounded-2xl bg-board p-9 shadow-panel outline-none portrait:inset-x-4 portrait:top-19 portrait:w-auto portrait:p-6"
    >
      <h2 id="how-title" className="font-display text-4xl font-extrabold portrait:text-3xl">
        How it works
      </h2>
      <ol className="mt-5 grid gap-4.5">
        {STEPS.map((step) => (
          <li key={step.title}>
            <h3 className="text-xl font-bold portrait:text-lg">{step.title}</h3>
            <p className="text-lg text-pretty text-mute portrait:text-base">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-7 flex items-center gap-6">
        <Button onClick={onClose}>Got it</Button>
        <Link href="/how-it-works" className="text-base font-semibold underline underline-offset-4">
          See what runs on chain
        </Link>
      </div>
    </section>
  );
}
