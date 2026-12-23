import { describe, expect, it } from "vitest";

import { Pacer } from "../src/scene/pacer";

interface Device {
  /** Refreshes per second of the screen. */
  hertz: number;
  /** How long one frame keeps the device from doing anything else, in milliseconds. */
  frameCost: number;
  /** Safari reports times in whole milliseconds. */
  rounded?: boolean;
  busy?: boolean;
  seconds?: number;
}

/** Plays a browser: a refresh that falls into the drawing of a frame is skipped. */
function run({ hertz, frameCost, rounded = false, busy = true, seconds = 12 }: Device) {
  const pacer = new Pacer();
  const refresh = 1000 / hertz;
  const frames: { at: number; covers: number }[] = [];
  let overloaded = 0;
  let freeAt = 0;
  for (let index = 1; index * refresh < seconds * 1000; index++) {
    const at = index * refresh;
    if (at < freeAt) continue;
    const covers = pacer.tick(rounded ? Math.round(at) : at, busy);
    if (covers === null) continue;
    freeAt = at + frameCost;
    frames.push({ at, covers });
    if (pacer.overloaded) {
      overloaded++;
      pacer.overloaded = false;
    }
  }
  // The first seconds are for finding the pace.
  const settled = frames.filter(({ at }) => at > (seconds - 4) * 1000);
  const gaps = settled.slice(1).map(({ at }, index) => at - settled[index]!.at);
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  return {
    fps: 1000 / mean,
    /** The longest distance of a gap from the usual one, in refreshes. */
    unevenness: Math.max(...gaps.map((gap) => Math.abs(gap - mean))) / refresh,
    /** How much the time that a frame moves the world differs from the time it is shown. */
    tremble: Math.max(
      ...settled.slice(1).map(({ covers }, index) => Math.abs(covers - gaps[index]!)),
    ),
    overloaded,
  };
}

describe("the pace of frames", () => {
  it("draws every refresh while something moves, on any screen that can", () => {
    // 120 Hz is a MacBook Pro in Chrome; Safari often gives it 60.
    for (const hertz of [60, 75, 90, 120, 144, 165]) {
      const { fps, unevenness, overloaded } = run({ hertz, frameCost: 3 });
      expect(fps).toBeCloseTo(hertz, 0);
      expect(unevenness).toBeLessThan(0.01);
      expect(overloaded).toBe(0);
    }
  });

  it("falls back to an even pace of about 60 when a fast screen asks too much", () => {
    for (const [hertz, fps] of [
      [120, 60],
      [144, 72],
      [165, 82.5],
    ] as const) {
      const slow = run({ hertz, frameCost: 9 });
      expect(slow.fps).toBeCloseTo(fps, 0);
      expect(slow.unevenness).toBeLessThan(0.01);
      expect(slow.overloaded).toBe(0);
    }
  });

  it("keeps snow and lights near 60 and evenly spaced", () => {
    for (const [hertz, fps] of [
      [60, 60],
      [75, 75],
      [120, 60],
      [144, 72],
    ] as const) {
      const calm = run({ hertz, frameCost: 3, busy: false });
      expect(calm.fps).toBeCloseTo(fps, 0);
      expect(calm.unevenness).toBeLessThan(0.01);
    }
  });

  it("moves the world evenly although Safari rounds the time", () => {
    for (const hertz of [60, 120]) {
      const { fps, tremble } = run({ hertz, frameCost: 3, rounded: true });
      expect(fps).toBeCloseTo(hertz, 0);
      expect(tremble).toBeLessThan(0.25);
    }
  });

  it("asks for relief when a normal screen cannot be kept up with", () => {
    expect(run({ hertz: 60, frameCost: 20 }).overloaded).toBeGreaterThan(0);
    expect(run({ hertz: 60, frameCost: 12 }).overloaded).toBe(0);
  });

  it("starts afresh after a pause instead of catching up with it", () => {
    const pacer = new Pacer();
    pacer.tick(1_000, true);
    pacer.tick(1_016.7, true);
    expect(pacer.tick(9_000, true)).toBeLessThan(20);
  });
});
