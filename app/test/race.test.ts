import { describe, expect, it, vi } from "vitest";

import { MEDLEY, MEDLEY_SECONDS, carolAt } from "../src/audio/carols";
import { EMPTY_SCENE, type SceneModel } from "../src/scene/model";
import { TRACK_SPEED } from "../src/scene/physics/sled";
import { stepRace } from "../src/scene/simulate";
import {
  FINISH_APPROACH_SECONDS,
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
  /** When the race's result reaches the browser, in seconds. */
  const RESULT_KNOWN = 11.3;
  const NAMES = ["You", "Bot 1", "Bot 2", "Bot 3", "Bot 4", "Bot 5"];

  /**
   * Runs a race whose lead keeps changing. The program's final prices arrive a moment after
   * the clock has run out and turn the order around one last time.
   */
  function race(orientation: "landscape" | "portrait", spread: number) {
    const world = newWorld();
    const final = [0.3, 1.1, -0.2, 0, 0.8, -0.6].map((share) => share * spread);
    const records: { time: number; line: number | null; camera: number; noses: number[] }[] = [];
    for (let time = 0; time < RESULT_KNOWN + 7; time += STEP) {
      const sway = Math.sin(time * 1.7) * spread * 0.15;
      const live = [spread + sway, spread - sway, 0.1 * spread, 0, -0.3 * spread, -0.6 * spread];
      const over = time >= RESULT_KNOWN;
      const model: SceneModel = {
        ...EMPTY_SCENE,
        phase: "race",
        names: NAMES,
        totals: over ? final : live,
        over,
      };
      stepRace(world, model, orientation, STEP, vi.fn(), vi.fn());
      records.push({
        time,
        line: world.finishLine,
        camera: world.camera,
        noses: world.sleds.map((sled) => world.camera + sled.x! + SLED_NOSE),
      });
    }
    return { world, records, final };
  }

  const order = (values: readonly number[]) =>
    values.map((_, seat) => seat).sort((a, b) => values[b]! - values[a]!);

  for (const orientation of ["landscape", "portrait"] as const) {
    for (const spread of [0.05, 0.4, 6]) {
      it(`is crossed in the final order, which then holds (${orientation}, ${spread}%)`, () => {
        const { world, records, final } = race(orientation, spread);
        const laid = records.filter(({ line }) => line !== null);
        // No line before the result is known, then one place on the ground.
        expect(laid[0]!.time).toBeCloseTo(RESULT_KNOWN, 1);
        expect(new Set(laid.map(({ line }) => line)).size).toBe(1);
        const line = laid[0]!.line!;
        // It is laid out of sight, far ahead of the camera.
        expect(line - laid[0]!.camera).toBeGreaterThan(2 * TRACK_SPEED);

        const crossed = records.find(({ noses }) => Math.max(...noses) >= line)!;
        const approach = crossed.time - RESULT_KNOWN;
        expect(Math.abs(approach - FINISH_APPROACH_SECONDS)).toBeLessThan(0.6);

        // From the line on the field stands in its final order, and hardly shifts.
        const after = records.filter(({ time }) => time >= crossed.time);
        const settled = records.at(-1)!;
        for (const { camera, noses } of after) {
          expect(order(noses)).toEqual(order(final));
          noses.forEach((nose, seat) =>
            expect(Math.abs(nose - camera - (settled.noses[seat]! - settled.camera))).toBeLessThan(
              2,
            ),
          );
        }
        // Everyone gets across before the field has stopped.
        expect(world.groundSpeed).toBe(0);
        for (const nose of settled.noses) expect(nose).toBeGreaterThan(line);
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
