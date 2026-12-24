"use client";

import type { ReactNode } from "react";

import { useNow } from "@/hooks/use-now";

const HURRY_SECONDS = 3;

interface HeadlineProps {
  children: ReactNode;
  /** Shown under the title on a phone and beside the logo on a wide screen. */
  note?: ReactNode;
  countdown?: ReactNode;
}

/** What is happening right now, at the top centre of a game screen. */
export function Headline({ children, note, countdown }: HeadlineProps) {
  return (
    <div className="pointer-events-none! absolute inset-x-0 top-4 mt-(--lift) flex flex-col items-center gap-3 portrait:top-17 portrait:gap-2">
      <div className="flex items-center gap-3.5 portrait:gap-2.5">
        <h1
          aria-live="polite"
          className="text-center font-display text-4xl leading-11! font-extrabold portrait:text-3xl portrait:leading-8!"
        >
          {children}
        </h1>
        {countdown}
      </div>
      {note && <p className="text-lg text-[#d3dfea] portrait:text-base">{note}</p>}
    </div>
  );
}

interface CountdownProps {
  /** Unix seconds. */
  endsAt: number;
  /** Full length in seconds, for the bar. */
  length: number;
}

/** Seconds left as a number on gold; red for the last three. */
export function Countdown({ endsAt, length }: CountdownProps) {
  const left = Math.max(0, Math.min(length, endsAt - useNow()));
  const hurry = left <= HURRY_SECONDS;
  return (
    <span
      role="timer"
      className={`tabular grid h-11 min-w-12.5 place-items-center rounded-xl px-2.5 text-3xl font-extrabold text-ink transition-colors portrait:h-8 portrait:min-w-9 portrait:rounded-lg portrait:px-1.5 portrait:text-xl ${
        hurry ? "bg-loss" : "bg-gold"
      }`}
    >
      {Math.ceil(left)}
    </span>
  );
}

/** The same time as a bar that runs out. */
export function CountdownBar({ endsAt, length }: CountdownProps) {
  const left = Math.max(0, Math.min(length, endsAt - useNow()));
  return (
    <div
      aria-hidden
      className="pointer-events-none! absolute top-17.75 left-1/2 mt-(--lift) h-1.75 w-65 -translate-x-1/2 overflow-hidden rounded-full bg-[#06101a]/70 portrait:top-27.5 portrait:h-1.5 portrait:w-50"
    >
      <div
        className={`h-full origin-left rounded-full transition-transform duration-250 ease-linear ${
          left <= HURRY_SECONDS ? "bg-loss" : "bg-gold"
        }`}
        style={{ transform: `scaleX(${left / length})` }}
      />
    </div>
  );
}
