import { describe, expect, it } from "vitest";

import { PACK_SIZE, crankPda, pickReturnPpm, roomPda, seatForPick } from "../src";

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

  it("derives distinct room and crank addresses", () => {
    const room = roomPda(0n);
    expect(room.equals(roomPda(1n))).toBe(false);
    expect(crankPda(room).equals(crankPda(roomPda(1n)))).toBe(false);
  });
});
