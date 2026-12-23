/**
 * Read-side views of a room. The draft rules mirror `programs/bagdraft/src/logic.rs`.
 */
import type { BN, IdlAccounts } from "@anchor-lang/core";
import type { PublicKey } from "@solana/web3.js";

import {
  EMPTY,
  PACK_SIZE,
  RUNNER_UP_SHARE_BPS,
  SCORE_SCALE,
  SEATS,
  WINNER_SHARE_BPS,
} from "./constants";
import type { Bagdraft } from "./idl/bagdraft";

export type RoomAccount = IdlAccounts<Bagdraft>["room"];
export type ConfigAccount = IdlAccounts<Bagdraft>["config"];

export type RoomStateName =
  | "open"
  | "starting"
  | "dealing"
  | "dealt"
  | "drafting"
  | "live"
  | "ended"
  | "settled"
  | "cancelled";

export function roomState(room: RoomAccount): RoomStateName {
  return Object.keys(room.state)[0] as RoomStateName;
}

export const toBigInt = (value: BN | number | bigint): bigint =>
  typeof value === "bigint" ? value : BigInt(value.toString());

/** Seat on the clock at `pickNo`. Even rounds follow `order`, odd rounds reverse it. */
export function seatForPick(order: readonly number[], pickNo: number): number {
  const round = Math.floor(pickNo / SEATS);
  const position = pickNo % SEATS;
  const index = round % 2 === 0 ? position : SEATS - 1 - position;
  return order[index]!;
}

export const isBot = (room: RoomAccount, seat: number) => (room.botMask & (1 << seat)) !== 0;

export function seatOf(room: RoomAccount, player: PublicKey): number | null {
  for (let seat = 0; seat < room.seatCount; seat++) {
    if (!isBot(room, seat) && room.seats[seat]!.equals(player)) return seat;
  }
  return null;
}

/** Pack slots a seat has drafted, in pick order. */
export function seatSlots(room: RoomAccount, seat: number): number[] {
  const slots: number[] = [];
  room.picks.forEach((slot, pickNo) => {
    if (slot !== EMPTY && seatForPick(room.order, pickNo) === seat) slots.push(slot);
  });
  return slots;
}

/** Seat on the clock, or null outside the draft. */
export function seatOnClock(room: RoomAccount): number | null {
  if (roomState(room) !== "drafting" || room.pickNo >= PACK_SIZE) return null;
  return seatForPick(room.order, room.pickNo);
}

export const isTaken = (room: RoomAccount, slot: number) => room.picks.includes(slot);

/** Return of one pick in parts per million; matches the program's integer math. */
export function pickReturnPpm(entry: bigint, exit: bigint): number {
  if (entry <= 0n || exit <= 0n) return 0;
  return Number(((exit - entry) * BigInt(SCORE_SCALE)) / entry);
}

/** The seat's captain once revealed at the opening bell, as a pack slot. */
export function revealedCaptain(room: RoomAccount, seat: number): number | null {
  const slot = room.captains[seat];
  return slot === undefined || slot === EMPTY ? null : slot;
}

/**
 * Bag return per seat in ppm, with the captains counted twice as on-chain. During the
 * match pass live raw prices per pack slot; a price that is still missing counts as no
 * move. Once the room has ended the recorded exit prices are used.
 */
export function bagScores(room: RoomAccount, livePrices?: readonly (bigint | null)[]): number[] {
  const scores = new Array<number>(SEATS).fill(0);
  room.picks.forEach((slot, pickNo) => {
    if (slot === EMPTY) return;
    const entry = toBigInt(room.entryPrices[slot]!);
    const exit = livePrices ? livePrices[slot] : toBigInt(room.exitPrices[slot]!);
    if (exit == null) return;
    const seat = seatForPick(room.order, pickNo);
    const weight = revealedCaptain(room, seat) === slot ? 2 : 1;
    scores[seat]! += pickReturnPpm(entry, exit) * weight;
  });
  return scores;
}

/** Pot of a full room and its split, with the same rounding as the program. */
export function payouts(room: RoomAccount): { pot: bigint; winner: bigint; runnerUp: bigint } {
  const pot = toBigInt(room.buyIn) * BigInt(SEATS);
  return {
    pot,
    winner: (pot * WINNER_SHARE_BPS) / 10_000n,
    runnerUp: (pot * RUNNER_UP_SHARE_BPS) / 10_000n,
  };
}
