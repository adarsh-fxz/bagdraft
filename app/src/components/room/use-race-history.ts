"use client";

import { SEATS } from "@bagdraft/sdk";
import { useEffect, useState } from "react";

import { chainNow } from "@/lib/clock";
import type { Game } from "@/lib/game";
import {
  type RaceSample,
  addSample,
  endWith,
  newHistory,
  sampleInterval,
} from "@/lib/race-history";

const storageKey = (id: bigint) => `bagdraft.race.${id}`;

function restore(id: bigint): readonly RaceSample[] {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageKey(id)) ?? "null") as unknown;
    return Array.isArray(saved) && saved.length > 0 ? (saved as RaceSample[]) : newHistory(SEATS);
  } catch {
    return newHistory(SEATS);
  }
}

/**
 * Records the race as this browser sees it, and keeps it across a reload. Once the race
 * is over, `totals` are the final scores and the line ends on them.
 */
export function useRaceHistory(
  game: Pick<Game, "id" | "liveAt" | "endsAt" | "matchSeconds">,
  totals: readonly number[] | null,
  over: boolean,
): readonly RaceSample[] {
  const { id, liveAt, endsAt, matchSeconds } = game;
  const [history, setHistory] = useState(() => restore(id));

  useEffect(() => {
    if (!totals) return;
    const interval = sampleInterval(matchSeconds);
    if (over) {
      const final = { at: endsAt - liveAt, totals: [...totals] };
      setHistory((previous) => endWith(previous, final, interval));
      return;
    }
    const at = Math.min(chainNow(), endsAt) - liveAt;
    if (at <= 0) return;
    setHistory((previous) => addSample(previous, { at, totals: [...totals] }, interval));
  }, [totals, over, liveAt, endsAt, matchSeconds]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(storageKey(id), JSON.stringify(history));
    } catch {
      // A full or blocked storage only loses the line on a reload.
    }
  }, [id, history]);

  return history;
}
