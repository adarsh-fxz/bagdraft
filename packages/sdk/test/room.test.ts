import { describe, expect, it } from "vitest";

import {
  EMPTY,
  PACK_SIZE,
  type RoomAccount,
  SEATS,
  bagScores,
  crankPda,
  pickReturnPpm,
  roomPda,
  seatForPick,
} from "../src";

describe("draft rules match the program", () => {
  it("snakes the order every round", () => {
    const order = [3, 0, 5, 1, 4, 2];
    const drafted = Array.from({ length: PACK_SIZE }, (_, pick) => seatForPick(order, pick));
    expect(drafted).toEqual([3, 0, 5, 1, 4, 2, 2, 4, 1, 5, 0, 3, 3, 0, 5, 1, 4, 2]);
  });

  it("computes pick returns in ppm with integer math", () => {
    expect(pickReturnPpm(100n, 101n)).toBe(10_000);
    expect(pickReturnPpm(200n, 150n)).toBe(-250_000);
    expect(pickReturnPpm(0n, 150n)).toBe(0);
  });

  it("doubles every captain on live prices, the same way as at the finish", () => {
    const slots = Array.from({ length: PACK_SIZE }, (_, slot) => slot);
    const exit = slots.map((slot) => 1_000_000n + BigInt(slot) * 1_000n);
    const room = {
      order: [0, 1, 2, 3, 4, 5],
      picks: slots,
      entryPrices: slots.map(() => 1_000_000n),
      exitPrices: exit,
      // Seat 0 holds slots 0, 11 and 12 and captains the last one; seat 5 has no captain.
      captains: [12, 1, 2, 3, 4, EMPTY],
    } as unknown as RoomAccount;

    const live = bagScores(room, exit);
    expect(live).toHaveLength(SEATS);
    expect(live[0]).toBe(0 + 11_000 + 2 * 12_000);
    expect(live[5]).toBe(5_000 + 6_000 + 17_000);
    expect(live).toEqual(bagScores(room));

    const missing = exit.map((price, slot) => (slot === 12 ? null : price));
    expect(bagScores(room, missing)[0]).toBe(11_000);
  });

  it("derives distinct room and crank addresses", () => {
    const room = roomPda(0n);
    expect(room.equals(roomPda(1n))).toBe(false);
    expect(crankPda(room).equals(crankPda(roomPda(1n)))).toBe(false);
  });
});
