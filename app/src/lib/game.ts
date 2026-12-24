import { BN } from "@anchor-lang/core";
import {
  EMPTY,
  PACK_SIZE,
  type RoomAccount,
  type RoomSnapshot,
  type RoomStateName,
  isBot,
  payouts,
  pickReturnPpm,
  revealedCaptain,
  roomState,
  seatForPick,
  seatOf,
  seatOnClock,
  seatSlots,
  toBigInt,
} from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { NO_NAMES, type Names, playerName } from "./format";

export interface GameSeat {
  index: number;
  name: string;
  bot: boolean;
  mine: boolean;
  /** Pack slots this seat has drafted, in pick order. */
  slots: readonly number[];
  /** The captain's pack slot, revealed when the race starts. */
  captain: number | null;
}

/** A room as the interface sees it: plain values, one time unit, no account layout. */
export interface Game {
  id: bigint;
  state: RoomStateName;
  /** Seats taken so far. */
  seats: readonly GameSeat[];
  /** The viewer's seat, or null when watching. */
  me: number | null;
  /** Catalog index per pack slot; null until the pack is dealt. */
  pack: readonly number[] | null;
  picks: readonly { slot: number; seat: number }[];
  onClock: number | null;
  /** All eighteen tokens are gone and captains can still be wrapped. */
  draftDone: boolean;
  /** Seconds the seat on the clock has for its pick. */
  allowance: number;
  /** Unix seconds. */
  turnStartedAt: number;
  liveAt: number;
  endsAt: number;
  matchSeconds: number;
  pot: bigint;
}

/** The wallets that hold seats in these rooms, each once. */
export function playersIn(rooms: readonly RoomAccount[]): PublicKey[] {
  const players = new Map<string, PublicKey>();
  for (const room of rooms) {
    for (let seat = 0; seat < room.seatCount; seat++) {
      if (!isBot(room, seat)) players.set(room.seats[seat]!.toBase58(), room.seats[seat]!);
    }
  }
  return [...players.values()];
}

/** "You", "Bot 2", a username, or the short address of a wallet without one. */
function seatName(room: RoomAccount, seat: number, me: number | null, names: Names): string {
  if (seat === me) return "You";
  if (!isBot(room, seat)) return playerName(room.seats[seat]!, names);
  let ordinal = 0;
  for (let index = 0; index <= seat; index++) if (isBot(room, index)) ordinal++;
  return `Bot ${ordinal}`;
}

export function viewRoom(
  { id, account }: Pick<RoomSnapshot, "id" | "account">,
  viewer: PublicKey | null,
  names: Names = NO_NAMES,
): Game {
  const me = viewer && seatOf(account, viewer);
  const onClock = seatOnClock(account);
  const state = roomState(account);
  return {
    id,
    state,
    me,
    onClock,
    seats: Array.from({ length: account.seatCount }, (_, index) => ({
      index,
      name: seatName(account, index, me, names),
      bot: isBot(account, index),
      mine: index === me,
      slots: seatSlots(account, index),
      captain: revealedCaptain(account, index),
    })),
    pack: account.pack[0] === EMPTY ? null : [...account.pack],
    picks: account.picks.flatMap((slot, pick) =>
      slot === EMPTY ? [] : [{ slot, seat: seatForPick(account.order, pick) }],
    ),
    draftDone: state === "drafting" && account.pickNo >= PACK_SIZE,
    allowance:
      onClock !== null && isBot(account, onClock) ? account.botPickSeconds : account.pickSeconds,
    turnStartedAt: Number(toBigInt(account.turnStartedAt)),
    liveAt: Number(toBigInt(account.liveAt)),
    endsAt: Number(toBigInt(account.endsAt)),
    matchSeconds: account.matchSeconds,
    pot: payouts(account).pot,
  };
}

/** A pick that has been sent and that the chain has not recorded yet. */
export interface PendingPick {
  slot: number;
  /** The turn it was made for. */
  pickNo: number;
}

/**
 * The room as it will be once the player's own pick lands, so that the game answers a
 * click at once. It only holds for the turn the pick was made for: as soon as the chain
 * has recorded any pick there, the chain's own state counts.
 */
export function withPick(
  room: RoomSnapshot,
  pending: PendingPick | null,
  now: number,
): RoomSnapshot {
  const { account } = room;
  if (!pending || roomState(account) !== "drafting" || account.pickNo !== pending.pickNo) {
    return room;
  }
  const picks = [...account.picks];
  picks[pending.pickNo] = pending.slot;
  const turnStartedAt = new BN(Math.floor(now));
  return { ...room, account: { ...account, picks, pickNo: pending.pickNo + 1, turnStartedAt } };
}

/** Seats that pick next, starting with the one on the clock. */
export function upcomingSeats(room: RoomAccount, count: number): number[] {
  const seats: number[] = [];
  for (let pick = room.pickNo; pick < PACK_SIZE && seats.length < count; pick++) {
    seats.push(seatForPick(room.order, pick));
  }
  return seats;
}

/** Whether the program has recorded the finish prices and the result. */
export const isOver = (state: RoomStateName | undefined): boolean =>
  state === "ended" || state === "settled";

/**
 * The prices a race is shown at: the live ones, then the ones the program recorded at the
 * finish. The race therefore ends on exactly the scores that are published after it.
 */
export function racePrices(
  latest: RoomAccount,
  live: readonly (bigint | null)[],
): readonly (bigint | null)[] {
  return isOver(roomState(latest)) ? latest.exitPrices.map(toBigInt) : live;
}

/** Return of a drafted token since the opening bell in ppm; null while its price loads. */
export function slotReturn(
  room: RoomAccount,
  slot: number,
  price: bigint | null | undefined,
): number | null {
  return price == null ? null : pickReturnPpm(toBigInt(room.entryPrices[slot]!), price);
}

/** Seats from first to last by `totals`; equal totals keep seat order. */
export const ranking = (totals: readonly number[]): number[] =>
  totals.map((_, seat) => seat).sort((a, b) => totals[b]! - totals[a]! || a - b);

/** Final ranking: the program decides first and second, scores decide the rest. */
export function finalRanking(room: RoomAccount): number[] {
  const podium = [room.winner, room.runnerUp];
  const scores = room.scores.map((score) => Number(toBigInt(score)));
  return [...podium, ...ranking(scores).filter((seat) => !podium.includes(seat))];
}
