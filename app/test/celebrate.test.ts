import { describe, expect, it } from "vitest";

import { enter, newCelebration } from "../src/scene/celebrate";
import { type Orientation, PODIUM, SLED, STAGE } from "../src/scene/layout";
import { EMPTY_SCENE, type SceneModel } from "../src/scene/model";
import { isBusy, step } from "../src/scene/simulate";
import { newWorld, settle } from "../src/scene/world";

const STEP = 1 / 120;
const WINNER = 3;
const SLOTS = [4, 9, 14];

const model: SceneModel = {
  ...EMPTY_SCENE,
  phase: "podium",
  names: ["You", "Bot 1", "Bot 2", "Bot 3", "Bot 4", "Bot 5"],
  picks: SLOTS.map((slot) => ({ slot, seat: WINNER })),
  winner: WINNER,
};

function podium(orientation: Orientation, own = false) {
  const world = newWorld();
  SLOTS.forEach((slot, index) => settle(world, slot, WINNER, index));
  world.celebration = newCelebration(WINNER, own);
  const sounds: string[] = [];
  const advance = () =>
    step(
      world,
      model,
      orientation,
      STEP,
      (sound) => sounds.push(sound),
      () => {},
    );
  return { world, sounds, advance };
}

describe.each<Orientation>(["landscape", "portrait"])(
  "the winner's entrance, %s",
  (orientation) => {
    const { x, scale } = PODIUM[orientation];
    const radius = SLED.bag.ball * scale;

    it("waits for its art, then brings the sled to rest exactly at its place", () => {
      const { world, advance } = podium(orientation);
      for (let tick = 0; tick < 240; tick++) advance();
      expect(world.celebration!.waiting).toBe(true);
      expect(world.flying).toHaveLength(0);

      enter(world, 0, orientation);
      expect(x + (SLED.width / 2) * scale - world.celebration!.distance).toBeCloseTo(0, 6);
      let previous = world.celebration!.distance;
      while (world.celebration!.speed > 0) {
        advance();
        expect(world.celebration!.distance).toBeLessThanOrEqual(previous);
        previous = world.celebration!.distance;
      }
      expect(previous).toBe(0);
    });

    it("throws every ornament into view and gets each one back, without a collision", () => {
      for (let run = 0; run < 25; run++) {
        const { world, advance } = podium(orientation);
        enter(world, 0, orientation);
        let highest = Infinity;
        let landed = 0;
        for (let tick = 1; tick <= 4 / STEP; tick++) {
          const before = world.flying.length;
          advance();
          const { flying } = world;
          if (before > 0 && flying.length === 0) landed = tick * STEP;
          flying.forEach((a, index) => {
            highest = Math.min(highest, a.y);
            for (const b of flying.slice(index + 1)) {
              expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * radius * 0.98);
            }
          });
        }
        expect(highest - radius).toBeGreaterThan(orientation === "portrait" ? 7 : 9);
        expect(highest).toBeLessThan(STAGE[orientation].height * 0.3);
        expect(landed).toBeGreaterThan(1.5);
        expect(landed).toBeLessThan(3);

        const bag = world.bags[WINNER]!;
        expect(bag.map((ball) => ball?.slot)).toEqual(SLOTS);
        for (const ball of bag) {
          expect(ball!.x).toBeGreaterThanOrEqual(SLED.bag.left + SLED.bag.ball - 1);
          expect(ball!.x).toBeLessThanOrEqual(SLED.bag.right - SLED.bag.ball + 1);
          expect(ball!.y).toBeLessThanOrEqual(SLED.bag.floor - SLED.bag.ball + 1);
        }
      }
    });

    it("ends with everything at rest and the confetti on the snow", () => {
      const { world, sounds, advance } = podium(orientation);
      enter(world, 0, orientation);
      for (let tick = 0; tick < 8 / STEP; tick++) advance();
      expect(isBusy(world, model)).toBe(false);
      expect(world.celebration).toBeNull();
      expect(world.papers.length).toBeGreaterThan(50);
      for (const paper of world.papers) expect(paper.y).toBe(paper.ground);
      expect(sounds.filter((sound) => sound === "pop")).toHaveLength(1);
      expect(sounds).not.toContain("cheer");
    });

    it("celebrates the viewer's own win with more", () => {
      const { world, sounds, advance } = podium(orientation, true);
      enter(world, 0, orientation);
      for (let tick = 0; tick < 8 / STEP; tick++) advance();
      expect(sounds.filter((sound) => sound === "pop")).toHaveLength(3);
      expect(sounds.filter((sound) => sound === "cheer")).toHaveLength(1);
      expect(world.papers.length).toBeLessThan(200);
    });
  },
);
