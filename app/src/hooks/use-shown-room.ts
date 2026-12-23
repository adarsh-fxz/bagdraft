"use client";

import { type RoomSnapshot, roomState } from "@bagdraft/sdk";
import { useState } from "react";

import { isOver } from "@/lib/game";
import { FINISH_APPROACH_SECONDS } from "@/scene/track";

import { useDelayed } from "./use-delayed";

/** The sleds need this long to reach the finish line, and about as long again to stop. */
const FINISH_MS = (FINISH_APPROACH_SECONDS + 2.2) * 1_000;

/**
 * The room as the screen shows it: the latest one, except that a race the player watched
 * stays for a moment after its end, so that the finish is seen before the result.
 */
export function useShownRoom(latest: RoomSnapshot | null): RoomSnapshot | null {
  const [race, setRace] = useState<RoomSnapshot | null>(null);
  const state = latest && roomState(latest.account);
  if (state === "live" && race !== latest) setRace(latest);

  const over = isOver(state ?? undefined);
  const coasted = useDelayed(over, FINISH_MS);
  return over && !coasted && race ? race : latest;
}
