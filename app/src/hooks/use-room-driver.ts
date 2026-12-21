"use client";

import { type ConfigAccount, type RoomSnapshot, SEATS, roomState, toBigInt } from "@bagdraft/sdk";
import type { Keypair, TransactionInstruction } from "@solana/web3.js";
import { useEffect, useRef, useState } from "react";

import { type Layer, client } from "@/lib/chain";
import { send } from "@/lib/rollup";

/** Seconds before a pending VRF deal may be requested again (matches the program). */
const DEAL_RETRY_SECONDS = 30;
/** Seconds before the same step is attempted again after a failure or a race. */
const RETRY_SECONDS = 5;

interface Step {
  name: string;
  layer: Layer;
  build: () => Promise<TransactionInstruction>;
}

/**
 * The next permissionless step that moves a room forward, if any. Every player in the
 * room runs this; whoever lands a step first wins, the others see the state move on.
 */
function nextStep(room: RoomSnapshot, config: ConfigAccount, payer: Keypair): Step | null {
  const { account, delegated } = room;
  const roomId = room.id;
  const payerKey = payer.publicKey;
  const now = Date.now() / 1000;

  switch (roomState(account)) {
    case "open":
      return account.seatCount === SEATS && !delegated
        ? {
            name: "Locking the room",
            layer: "base",
            build: () => client.startRoomIx({ payer: payerKey, roomId }),
          }
        : null;
    case "starting":
      return delegated
        ? {
            name: "Dealing the pack",
            layer: "er",
            build: () => client.dealIx({ payer: payerKey, roomId }),
          }
        : null;
    case "dealing":
      return now - Number(toBigInt(account.dealRequestedAt)) > DEAL_RETRY_SECONDS
        ? {
            name: "Re-dealing the pack",
            layer: "er",
            build: () => client.dealIx({ payer: payerKey, roomId }),
          }
        : null;
    case "dealt":
      return {
        name: "Starting the clock",
        layer: "er",
        build: () => client.startDraftIx({ payer: payerKey, roomId }),
      };
    case "ended":
      return delegated
        ? {
            name: "Sending results to Solana",
            layer: "er",
            build: () => client.finalizeIx({ payer: payerKey, room }),
          }
        : { name: "Paying out", layer: "base", build: () => client.settleIx({ room, config }) };
    default:
      return null;
  }
}

/** Drives a room through its lifecycle with the player's key. */
export function useRoomDriver(
  room: RoomSnapshot | null,
  config: ConfigAccount | null,
  payer: Keypair | null,
) {
  const [activity, setActivity] = useState<string | null>(null);
  const attempts = useRef(new Map<string, number>());
  const busy = useRef(false);

  useEffect(() => {
    if (!room || !config || !payer || busy.current) return;
    const step = nextStep(room, config, payer);
    if (!step) {
      setActivity(null);
      return;
    }
    const key = `${room.id}:${step.name}`;
    const last = attempts.current.get(key) ?? 0;
    if (Date.now() - last < RETRY_SECONDS * 1000) return;
    attempts.current.set(key, Date.now());

    busy.current = true;
    setActivity(step.name);
    step
      .build()
      .then((instruction) => send(step.layer, [instruction], payer))
      .catch(() => {
        // Another player may have landed the same step first; the next poll shows it.
      })
      .finally(() => {
        busy.current = false;
      });
  }, [room, config, payer]);

  return activity;
}
