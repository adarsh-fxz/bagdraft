import type { RoomAccount, RoomSnapshot } from "@bagdraft/sdk";
import { Keypair, PublicKey } from "@solana/web3.js";
import { describe, expect, it } from "vitest";

import { percentAxis, smoothPath } from "../src/lib/chart";
import { ago, duration, price } from "../src/lib/format";
import { finalRanking, racePrices, ranking, viewRoom, withPick } from "../src/lib/game";
import { priceLine } from "../src/lib/price-line";
import { addSample, calm, calmStep, endWith, newHistory, trailOf } from "../src/lib/race-history";
import { inviteText, postOnX, shareText } from "../src/lib/share";
import { type SceneView, sceneModel } from "../src/components/room/scene-model";

describe("charts", () => {
  it("never curves past a measured value", () => {
    const path = smoothPath([
      [0, 10],
      [10, 40],
      [20, 40],
      [30, 5],
    ]);
    const heights = [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((match) => Number(match[2]));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(5);
    expect(Math.max(...heights)).toBeLessThanOrEqual(40);
  });

  it("puts a handful of round ticks on the axis, zero among them", () => {
    for (const [low, high] of [
      [-0.06, 0.12],
      [-1.84, 0.1],
      [-12, 30],
    ] as const) {
      const { ticks, min, max } = percentAxis(low, high);
      expect(ticks.length).toBeGreaterThanOrEqual(3);
      expect(ticks.length).toBeLessThanOrEqual(8);
      expect(ticks.some((tick) => Math.abs(tick) < 1e-9)).toBe(true);
      expect(min).toBeLessThanOrEqual(low);
      expect(max).toBeGreaterThanOrEqual(high);
    }
  });
});

describe("race history", () => {
  it("starts everyone at zero and skips samples that come too soon", () => {
    const start = newHistory(6);
    expect(start).toEqual([{ at: 0, totals: [0, 0, 0, 0, 0, 0] }]);
    const one = addSample(start, { at: 1, totals: [1, 0, 0, 0, 0, 0] }, 1);
    expect(one).toHaveLength(2);
    expect(addSample(one, { at: 1.4, totals: [2, 0, 0, 0, 0, 0] }, 1)).toBe(one);
  });

  it("ends exactly on the final result, also right after another sample", () => {
    const history = [0, 57, 58.1, 59.2].map((at) => ({ at, totals: [at] }));
    const ended = endWith(history, { at: 60, totals: [7] }, 1);
    expect(ended.map(({ at }) => at)).toEqual([0, 57, 58.1, 60]);
    expect(ended.at(-1)!.totals).toEqual([7]);
    // A late sample at the bell itself is replaced, and repeating the result changes nothing.
    expect(endWith([...history, { at: 60, totals: [3] }], { at: 60, totals: [7] }, 1)).toEqual(
      ended,
    );
    expect(endWith(ended, { at: 60, totals: [7] }, 1)).toBe(ended);
  });

  it("marks the time nobody watched as a gap", () => {
    const history = [0, 1, 2, 30, 31].map((at) => ({ at, totals: [at] }));
    const { watched, gaps } = trailOf(history, 0, 1);
    expect(watched).toEqual([
      [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
      [
        [30, 30],
        [31, 31],
      ],
    ]);
    expect(gaps).toEqual([
      [
        [2, 2],
        [30, 30],
      ],
    ]);
  });

  it("keeps the first and the latest value exact when it calms a line", () => {
    const run = Array.from({ length: 23 }, (_, at) => [at, at % 2] as const);
    const points = calm(run, 4);
    expect(points[0]).toEqual(run[0]);
    expect(points.at(-1)).toEqual(run.at(-1));
    expect(points.length).toBeLessThan(run.length);
  });
});

describe("a calm race line", () => {
  const samples = (count: number) =>
    Array.from({ length: count }, (_, at) => [at, Math.sin(at * 1.3) + at / 50] as const);

  it("has about as many points in a long race as in a short one", () => {
    for (const [seconds, count] of [
      [60, 60],
      [120, 120],
      [300, 240],
      [600, 240],
    ] as const) {
      const points = calm(samples(count), calmStep(seconds));
      expect(points.length).toBeGreaterThanOrEqual(14);
      expect(points.length).toBeLessThanOrEqual(26);
    }
  });

  it("does not move what it has already drawn when a new price comes in", () => {
    const step = calmStep(600);
    for (let count = 30; count < 200; count++) {
      const before = calm(samples(count), step).slice(0, -1);
      const after = calm(samples(count + 1), step);
      expect(after.slice(0, before.length)).toEqual(before);
    }
  });
});

describe("a token's price line", () => {
  it("measures the live price against the price a day ago", () => {
    const line = priceLine(110, { open: 100, last: 109, hours: [100, 105] });
    expect(line.change).toBeCloseTo(100_000);
    expect(line.points).toEqual([100, 105, 110]);
  });

  it("does not mistake a different exchange's price for a move", () => {
    // The source says 100 to 98, a 2% loss; the oracle's market sits 10% higher.
    const line = priceLine(107.8, { open: 100, last: 98, hours: [100, 99] });
    expect(line.change).toBeCloseTo(-20_000);
    expect(line.points[0]).toBeCloseTo(110);
    expect(line.points.at(-1)).toBe(107.8);
  });

  it("falls back to the prices seen so far, and says so", () => {
    const line = priceLine(99, null, [100, 101, 99]);
    expect(line.change).toBeCloseTo(-10_000);
    expect(line.since).toBe("Since you joined");
  });
});

describe("the end of a race", () => {
  it("moves from the live prices to the ones the program recorded", () => {
    const live = [101n, null, 99n];
    const room = (state: string) =>
      ({ state: { [state]: {} }, exitPrices: [102n, 100n, 98n] }) as unknown as RoomAccount;
    expect(racePrices(room("live"), live)).toBe(live);
    expect(racePrices(room("ended"), live)).toEqual([102n, 100n, 98n]);
    expect(racePrices(room("settled"), live)).toEqual([102n, 100n, 98n]);
  });
});

describe("a pick that is on its way", () => {
  const EMPTY = 255;
  const you = Keypair.generate().publicKey;
  const roomAfter = (picks: number[], state = "drafting") =>
    ({
      id: 1n,
      delegated: true,
      account: {
        state: { [state]: {} },
        seats: [you, ...Array.from({ length: 5 }, () => PublicKey.default)],
        seatCount: 6,
        botMask: 0b111110,
        order: [1, 0, 2, 3, 4, 5],
        pack: Array.from({ length: 18 }, (_, slot) => slot),
        picks: [...picks, ...new Array<number>(18 - picks.length).fill(EMPTY)],
        pickNo: picks.length,
        captains: new Array<number>(6).fill(EMPTY),
        pickSeconds: 10,
        botPickSeconds: 2,
        buyIn: 1n,
        turnStartedAt: 100n,
        liveAt: 0n,
        endsAt: 0n,
      },
    }) as unknown as RoomSnapshot;
  const pending = { slot: 4, pickNo: 1 };

  it("is in the player's bag at once, and the next seat is on the clock", () => {
    const before = roomAfter([9]);
    expect(viewRoom(before, you).onClock).toBe(0);
    const game = viewRoom(withPick(before, pending, 105.7), you);
    expect(game.seats[0]!.slots).toEqual([4]);
    expect(game.onClock).toBe(2);
    expect(game.turnStartedAt).toBe(105);
    // The chain's own record is left alone.
    expect(before.account.picks[1]).toBe(EMPTY);
  });

  it("gives way as soon as the chain has recorded that turn, whatever it recorded", () => {
    const landed = roomAfter([9, 4]);
    expect(withPick(landed, pending, 106)).toBe(landed);
    const tooLate = roomAfter([9, 12]);
    expect(viewRoom(withPick(tooLate, pending, 106), you).seats[0]!.slots).toEqual([12]);
    expect(withPick(roomAfter([9], "live"), pending, 106).account.pickNo).toBe(1);
    const nothing = roomAfter([9]);
    expect(withPick(nothing, null, 106)).toBe(nothing);
  });
});

describe("sharing a result", () => {
  const seats = ["You", "Bot 1", "Bot 2"].map((name, index) => ({
    index,
    name,
    tightName: name,
    bot: index > 0,
    mine: index === 0,
    slots: [],
    captain: null,
  }));

  it("says how the player did, or who won when watching", () => {
    const say = (me: number | null, order: number[]) =>
      shareText({ id: 7n, me, seats: seats.map((s) => ({ ...s, mine: s.index === me })) }, order);
    expect(say(0, [0, 1, 2])).toMatch(/^My bag won room 7 on BAGDRAFT/);
    expect(say(0, [2, 0, 1])).toMatch(/^My bag came 2nd in room 7 on BAGDRAFT/);
    expect(say(null, [2, 0, 1])).toMatch(/^Bot 2 won room 7 on BAGDRAFT/);
  });

  it("tells friends how long the race of this room is", () => {
    expect(inviteText(60)).toContain("for 1 min.");
    expect(inviteText(600)).toContain("for 10 min.");
  });

  it("writes the post with its link for X", () => {
    const link = new URL(postOnX("My bag won & more", "https://bagdraft.vercel.app/room/7"));
    expect(link.host).toBe("x.com");
    expect(link.searchParams.get("text")).toBe("My bag won & more");
    expect(link.searchParams.get("url")).toBe("https://bagdraft.vercel.app/room/7");
  });
});

describe("ranking", () => {
  it("follows the program for the paid places, also on a tie", () => {
    const scores = [5n, 9n, 5n, -1n, 9n, 0n];
    const room = { winner: 4, runnerUp: 1, scores } as unknown as RoomAccount;
    expect(finalRanking(room)).toEqual([4, 1, 0, 2, 5, 3]);
  });

  it("orders seats by total and keeps seat order on a tie", () => {
    expect(ranking([5, 9, 5, -1, 9, 0])).toEqual([1, 4, 0, 2, 5, 3]);
  });
});

describe("the scene", () => {
  const view: SceneView = {
    focus: null,
    captain: null,
    wrapping: false,
    totals: [],
    over: false,
    winner: null,
  };
  const game = {
    id: 1n,
    state: "drafting",
    seats: [
      { index: 0, name: "You", tightName: "You", bot: false, mine: true, slots: [], captain: null },
      {
        index: 1,
        name: "Bot 1",
        tightName: "Bot 1",
        bot: true,
        mine: false,
        slots: [],
        captain: null,
      },
    ],
    me: 0,
    pack: null,
    picks: [],
    onClock: 0,
    draftDone: false,
    allowance: 10,
    turnStartedAt: 0,
    liveAt: 0,
    endsAt: 120,
    matchSeconds: 120,
    pot: 0n,
  } as const;

  it("shows the gift boxes only to a player whose bag is full", () => {
    expect(sceneModel(game, view).phase).toBe("tree");
    expect(sceneModel(game, { ...view, wrapping: true }).phase).toBe("gifts");
    expect(sceneModel({ ...game, me: null }, { ...view, wrapping: true }).phase).toBe("tree");
  });

  it("hands the canvas percentages and the finish time", () => {
    const model = sceneModel({ ...game, state: "live" }, { ...view, totals: [12_345, -500] });
    expect(model.phase).toBe("race");
    expect(model.totals).toEqual([1.2345, -0.05]);
    expect(model.endsAt).toBe(120);
    expect(model.over).toBe(false);
    expect(sceneModel({ ...game, state: "live" }, { ...view, over: true }).over).toBe(true);
    expect(model.bots).toEqual([1]);
  });
});

describe("race lengths and times", () => {
  it("names every race length and its halfway mark", () => {
    expect([60, 120, 300, 600].map(duration)).toEqual(["1 min", "2 min", "5 min", "10 min"]);
    expect([60, 120, 300, 600].map((seconds) => duration(seconds / 2))).toEqual([
      "30 s",
      "1 min",
      "2.5 min",
      "5 min",
    ]);
  });

  it("rounds the time since a race down to one unit", () => {
    expect([-2, 59, 60, 3_599, 3_600, 86_399, 172_800].map(ago)).toEqual([
      "just now",
      "just now",
      "1 min ago",
      "59 min ago",
      "1 h ago",
      "23 h ago",
      "2 d ago",
    ]);
  });
});

describe("price format", () => {
  it.each([
    [97_123.4, "$97,123"],
    [441.371, "$441.37"],
    [0.0474, "$0.0474"],
    [0.00001234, "$0.0₄123"],
    [0.0099999, "$0.0100"],
    [0.00099999, "$0.0₂100"],
    [0, "–"],
  ])("shows %d as %s", (value, text) => {
    expect(price(value)).toBe(text);
  });
});
