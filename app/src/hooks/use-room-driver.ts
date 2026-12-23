"use client";

import type { ConfigAccount, RoomSnapshot } from "@bagdraft/sdk";
import type { Keypair } from "@solana/web3.js";
import { useEffect, useRef } from "react";

import { repeat } from "@/lib/repeat";
import { send } from "@/lib/rollup";
import { nextStep } from "@/lib/room-steps";

/** Seconds before the same step is attempted again after a failure or a race. */
const RETRY_SECONDS = 5;
const CHECK_MS = 1_000;

/**
 * Drives a room through its lifecycle with the player's key. Everyone in the room runs
 * this; whoever lands a step first wins, the others see the state move on.
 */
export function useRoomDriver(
  room: RoomSnapshot | null,
  config: ConfigAccount | null,
  payer: Keypair | null,
): void {
  const attempts = useRef(new Map<string, number>());

  useEffect(() => {
    if (!room || !config || !payer) return;
    const takeStep = async () => {
      const step = await nextStep(room, config, payer);
      if (!step) return;
      const key = `${room.id}:${step.name}`;
      if (Date.now() - (attempts.current.get(key) ?? 0) < RETRY_SECONDS * 1000) return;
      attempts.current.set(key, Date.now());
      // Another player may land the same step first; then the room moves on without this one.
      await send(step.layer, [await step.build()], payer);
    };
    // Not only when the room changes: a step can fail, or become due as time passes.
    return repeat(takeStep, CHECK_MS);
  }, [room, config, payer]);
}
