"use client";

import {
  type ConfigAccount,
  type RoomSnapshot,
  SEATS,
  roomState,
  roomVaultPda,
  toBigInt,
} from "@bagdraft/sdk";
import type { Keypair, TransactionInstruction } from "@solana/web3.js";
import { useEffect, useRef, useState } from "react";

import { type Layer, baseConnection, client } from "@/lib/chain";
import { send } from "@/lib/rollup";

/** Seconds before a pending VRF deal may be requested again (matches the program). */
const DEAL_RETRY_SECONDS = 30;
/** Seconds before a deal that never landed lets anyone abort the room (matches the program). */
const ABORT_DEAL_SECONDS = 120;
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
async function nextStep(
  room: RoomSnapshot,
  config: ConfigAccount,
  payer: Keypair,
): Promise<Step | null> {
  const { account, delegated } = room;
  const roomId = room.id;
  const payerKey = payer.publicKey;
  const dealAge = Date.now() / 1000 - Number(toBigInt(account.dealRequestedAt));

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
      if (dealAge > ABORT_DEAL_SECONDS) {
        return {
          name: "Calling off the room",
          layer: "er",
          build: () => client.abortRoomIx({ payer: payerKey, roomId }),
        };
      }
      return dealAge > DEAL_RETRY_SECONDS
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
        : {
            name: "Paying out",
            layer: "base",
            build: () => client.settleIx({ room, config }),
          };
    case "cancelled": {
      if (delegated) return null;
      const vault = await baseConnection.getTokenAccountBalance(roomVaultPda(room.address));
      return vault.value.amount === "0"
        ? null
        : {
            name: "Refunding buy-ins",
            layer: "base",
            build: () => client.refundIx({ caller: payerKey, room, config }),
          };
    }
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
    busy.current = true;
    const run = async () => {
      const step = await nextStep(room, config, payer);
      if (!step) {
        setActivity(null);
        return;
      }
      const key = `${room.id}:${step.name}`;
      if (Date.now() - (attempts.current.get(key) ?? 0) < RETRY_SECONDS * 1000) return;
      attempts.current.set(key, Date.now());
      setActivity(step.name);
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

  return activity;
}
