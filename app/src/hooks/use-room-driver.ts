"use client";

import type { ConfigAccount, RoomSnapshot } from "@bagdraft/sdk";
import type { Keypair } from "@solana/web3.js";
import { useEffect, useRef } from "react";

import { send } from "@/lib/rollup";
import { nextStep } from "@/lib/room-steps";

/** Seconds before the same step is attempted again after a failure or a race. */
const RETRY_SECONDS = 5;

/**
 * Drives a room through its lifecycle with the player's key. Every player in the room runs
 * this; whoever lands a step first wins, the others see the state move on.
 */
export function useRoomDriver(
  room: RoomSnapshot | null,
  config: ConfigAccount | null,
  payer: Keypair | null,
): void {
  const attempts = useRef(new Map<string, number>());
  const busy = useRef(false);

  useEffect(() => {
    if (!room || !config || !payer || busy.current) return;
    busy.current = true;
    const run = async () => {
      const step = await nextStep(room, config, payer);
      if (!step) return;
      const key = `${room.id}:${step.name}`;
      if (Date.now() - (attempts.current.get(key) ?? 0) < RETRY_SECONDS * 1000) return;
      attempts.current.set(key, Date.now());
      await send(step.layer, [await step.build()], payer);
    };
    run()
      .catch(() => {
        // Another player may have landed the same step first; the next poll shows it.
      })
      .finally(() => {
        busy.current = false;
      });
  }, [room, config, payer]);
}
