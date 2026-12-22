import {
  type ConfigAccount,
  type RoomSnapshot,
  type RoomStateName,
  roomState,
  toBigInt,
} from "@bagdraft/sdk";
import type { Keypair } from "@solana/web3.js";

import { client } from "./chain";
import { chainNow } from "./clock";
import { fetchRecentRooms } from "./recent-rooms";
import { nextStep } from "./room-steps";
import { send, useRollup } from "./rollup";

/** Players who are still there get this long to take a step themselves. */
const LEFT_ALONE_SECONDS = 30;
/** Commit, undelegate and settle, with room for a retry each. */
const MAX_STEPS = 6;
const STEP_PAUSE_MS = 3_000;
/** States that end by themselves within seconds. */
const UNDERWAY: ReadonlySet<RoomStateName> = new Set(["starting", "dealing"]);

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Nobody took the next step in time, so every player must have closed the page. */
function isLeft({ account }: RoomSnapshot): boolean {
  const dueAt =
    roomState(account) === "ended"
      ? Number(toBigInt(account.liveAt)) + account.matchSeconds
      : Math.max(Number(toBigInt(account.fillDeadline)), Number(toBigInt(account.dealRequestedAt)));
  return chainNow() - dueAt > LEFT_ALONE_SECONDS;
}

async function finish(id: bigint, config: ConfigAccount, payer: Keypair): Promise<void> {
  for (let step = 0; step < MAX_STEPS; step++) {
    const room = await (useRollup.getState().client ?? client).fetchRoom(id);
    if (!isLeft(room)) return;
    const next = await nextStep(room, config, payer);
    if (next) {
      // A step can fail because someone else was faster; the next look at the room tells.
      await send(next.layer, [await next.build()], payer).catch(() => undefined);
    } else if (!UNDERWAY.has(roomState(room.account))) {
      return;
    }
    await pause(STEP_PAUSE_MS);
  }
}

async function finishAll(payer: Keypair): Promise<void> {
  const [rooms, config] = await Promise.all([fetchRecentRooms(), client.fetchConfig()]);
  for (const { id, state } of rooms) {
    if (state !== "settled") await finish(id, config, payer);
  }
}

let running: Promise<void> | null = null;

/**
 * Moves on recent rooms that every player left, up to the payout. There is no server to do
 * it, so whoever opens a room or has just been paid out does, in the background and for a
 * network fee. A failure is left to the next player.
 */
export function finishLeftRooms(payer: Keypair): Promise<void> {
  running ??= finishAll(payer)
    .catch(() => undefined)
    .finally(() => {
      running = null;
    });
  return running;
}
