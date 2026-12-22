"use client";

import { type RoomSnapshot, roomState } from "@bagdraft/sdk";
import { useState } from "react";

import { useDelayed } from "./use-delayed";

/** The sleds need about this long to cross the finish line and come to a stop. */
const COAST_MS = 2_500;

/**
 * The room as the screen shows it: the latest one, except that a race the player watched
 * stays for a moment after its end, so that the finish is seen before the result.
 */
export function useShownRoom(latest: RoomSnapshot | null): RoomSnapshot | null {
  const [race, setRace] = useState<RoomSnapshot | null>(null);
  const state = latest && roomState(latest.account);
  if (state === "live" && race !== latest) setRace(latest);

  const over = state === "ended" || state === "settled";
  const coasted = useDelayed(over, COAST_MS);
  return over && !coasted && race ? race : latest;
}
