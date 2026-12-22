import { describe, expect, it } from "vitest";

import { MEDLEY, MEDLEY_SECONDS, carolAt } from "../src/audio/carols";
import { LANES, START, laneOf, raceScaleFor, tickLabel, tickStep } from "../src/scene/track";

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
