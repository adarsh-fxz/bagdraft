import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MEDLEY, MEDLEY_SECONDS, carolAt } from "../src/audio/carols";
import { EMPTY_SCENE, type SceneModel } from "../src/scene/model";
import { TRACK_SPEED } from "../src/scene/physics/sled";
import { stepRace } from "../src/scene/simulate";
import {
  LANES,
  SLED_NOSE,
  START,
  laneOf,
  raceScaleFor,
  tickLabel,
  tickStep,
} from "../src/scene/track";
import { newWorld } from "../src/scene/world";

describe("race track", () => {
  it("gives the viewer the front lane and every rival one of their own", () => {
    for (const me of [null, 0, 2, 5]) {
      const lanes = Array.from({ length: LANES }, (_, seat) => laneOf(seat, me));
      expect(new Set(lanes).size).toBe(LANES);
      expect(Math.min(...lanes)).toBe(0);
      expect(Math.max(...lanes)).toBe(LANES - 1);
      if (me !== null) expect(lanes[me]).toBe(0);
    }
  });

  it("keeps the whole field in view", () => {
    for (const totals of [
      [0, 0, 0, 0, 0, 0],
      [0.02, -0.01, 0, 0.04, 0.01, -0.03],
      [4, -3, 1, 0.5, -8, 2],
    ]) {
      const scale = raceScaleFor(totals, "landscape");
      for (const total of totals) {
        const x = START.landscape + scale * total;
        expect(x).toBeGreaterThanOrEqual(START.landscape - 17.01);
        expect(x).toBeLessThanOrEqual(START.landscape + 44.01);
      }
    }
  });

  it("labels marks with round steps", () => {
    expect(tickStep(300, 11)).toBe(0.05);
    expect(tickStep(20, 11)).toBe(1);
    expect(tickLabel(0.05, 0.05)).toBe("+0.05%");
    expect(tickLabel(-0.5, 0.5)).toBe("−0.5%");
    expect(tickLabel(2, 1)).toBe("+2%");
  });
});

describe("the finish line", () => {
  const STEP = 1 / 120;
  const RACE_SECONDS = 10;
  const NAMES = ["You", "Bot 1", "Bot 2", "Bot 3", "Bot 4", "Bot 5"];

  beforeEach(() => void vi.useFakeTimers({ now: 1_000_000_000 }));
  afterEach(() => void vi.useRealTimers());

  /** Runs a race whose lead keeps changing, and records every step near its end. */
  function race(orientation: "landscape" | "portrait", spread: number) {
    const world = newWorld();
    const model: SceneModel = {
      ...EMPTY_SCENE,
      phase: "race",
      names: NAMES,
      endsAt: Date.now() / 1000 + RACE_SECONDS,
    };
    const records: { time: number; line: number | null; camera: number; noses: number[] }[] = [];
    for (let time = 0; time < RACE_SECONDS + 6; time += STEP) {
      const sway = Math.sin(time * 1.7) * spread * 0.15;
      const totals = [spread + sway, spread - sway, 0.1 * spread, 0, -0.3 * spread, -0.6 * spread];
      stepRace(world, { ...model, totals }, orientation, STEP, vi.fn(), vi.fn());
      vi.advanceTimersByTime(STEP * 1000);
      records.push({
        time,
        line: world.finishLine,
        camera: world.camera,
        noses: world.sleds.map((sled) => world.camera + sled.x! + SLED_NOSE),
      });
    }
    return { world, records };
  }

  for (const orientation of ["landscape", "portrait"] as const) {
    for (const spread of [0.05, 0.4, 6]) {
      it(`stays on the snow and is crossed at the bell (${orientation}, ${spread}%)`, () => {
        const { world, records } = race(orientation, spread);
        const laid = records.filter(({ line }) => line !== null);
        // It is one place on the ground from the moment it is laid, whatever the sleds do.
        expect(new Set(laid.map(({ line }) => line)).size).toBe(1);
        const line = laid[0]!.line!;
        // It is laid out of sight, far ahead of the camera.
        expect(line - laid[0]!.camera).toBeGreaterThan(2.5 * TRACK_SPEED);

        const crossed = records.find(({ noses }) => Math.max(...noses) >= line)!;
        expect(Math.abs(crossed.time - RACE_SECONDS)).toBeLessThan(0.35);
        // Everyone gets across before the field has stopped.
        expect(world.groundSpeed).toBe(0);
        for (const nose of records.at(-1)!.noses) expect(nose).toBeGreaterThan(line);
      });
    }
  }
});

describe("race music", () => {
  it("plays for the whole two minutes without a silent gap", () => {
    let previousEnd = 0;
    for (const note of MEDLEY) {
      expect(note.at - previousEnd).toBeLessThan(0.8);
      previousEnd = Math.max(previousEnd, note.at + note.seconds);
      expect(note.at).toBeLessThan(MEDLEY_SECONDS);
      expect(note.midi).toBeGreaterThan(40);
      expect(note.midi).toBeLessThan(100);
    }
    expect(MEDLEY_SECONDS - previousEnd).toBeLessThan(0.8);
  });

  it("names the carol that is playing, also in a longer race", () => {
    expect(carolAt(0)).toBe("Jingle Bells");
    expect(carolAt(40)).toBe("Deck the Halls");
    expect(carolAt(119)).toBe("Carol of the Bells");
    expect(carolAt(120 + 70)).toBe("We Wish You");
  });
});
