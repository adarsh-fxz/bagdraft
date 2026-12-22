import { describe, expect, it } from "vitest";

import { GRAVITY, HANGERS, RESTING, SLED } from "../src/scene/layout";
import { type Bag, movingBall, stepBag } from "../src/scene/physics/bag";
import { choose, newGift, stepGift } from "../src/scene/physics/gift";
import { fly, launch, pendulumLength, swing } from "../src/scene/physics/ornament";
import { newSled, stepSled } from "../src/scene/physics/sled";

const STEP = 1 / 120;
const RADIUS = SLED.bag.ball;
/** Gravity in sled sprite pixels, as bags beside the tree feel it. */
const BAG_GRAVITY = GRAVITY / (20 / 660);

/** Repeatable random numbers, so a failure can be reproduced. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16_807) % 2_147_483_647) / 2_147_483_647;
}

describe("throwing an ornament", () => {
  it("follows a true parabola and lands on its target", () => {
    const from = { x: 72, y: 20 };
    const to = { x: 30, y: 76 };
    const flight = launch(from, to, 0.85);
    const { vx, vy } = flight;
    let time = 0;
    while (fly(flight, STEP)) {
      time += STEP;
      expect(flight.x).toBeCloseTo(from.x + vx * time, 8);
      expect(flight.y).toBeCloseTo(from.y + vy * time + 0.5 * GRAVITY * time ** 2, 8);
    }
    expect(Math.hypot(flight.x - to.x, flight.y - to.y)).toBeLessThan(1.6);
  });
});

describe("an ornament on the tree", () => {
  it("swings with the period of a physical pendulum", () => {
    const hanger = HANGERS.landscape[0]!;
    const calm = { ...hanger, x: 0 };
    const ornament = { angle: 0.12, velocity: 0 };
    const crossings: number[] = [];
    let previous = ornament.angle;
    for (let step = 1; step < 1_200; step++) {
      // Frozen at t = 0, where the wind is still.
      swing(ornament, calm, 0, STEP);
      if (previous < 0 && ornament.angle >= 0) crossings.push(step * STEP);
      previous = ornament.angle;
    }
    const period = (crossings.at(-1)! - crossings[0]!) / (crossings.length - 1);
    const expected = 2 * Math.PI * Math.sqrt(pendulumLength(hanger.r) / GRAVITY);
    expect(period / expected).toBeCloseTo(1, 1);
    expect(Math.abs(ornament.angle)).toBeLessThan(0.012);
  });
});

describe("ornaments in a bag", () => {
  const random = sequence(42);
  const drop = (slot: number) =>
    movingBall(slot, {
      x: 140 + random() * 80,
      y: -120 - slot * 130 - random() * 60,
      vx: (random() - 0.5) * 300,
      vy: random() * 900,
      angle: 0,
      spin: 0,
    });

  it("come to rest inside the bag without overlapping or gaining energy", () => {
    for (let trial = 0; trial < 200; trial++) {
      const bag: Bag = [drop(0), drop(1), drop(2)];
      const balls = bag.map((ball) => ball!);
      const energy = () =>
        balls.reduce(
          (sum, ball) => sum + 0.5 * (ball.vx ** 2 + ball.vy ** 2) - BAG_GRAVITY * ball.y,
          0,
        );
      const total = balls.reduce(
        (sum, ball) => sum + BAG_GRAVITY * (150 - ball.y) + 0.5 * (ball.vx ** 2 + ball.vy ** 2),
        0,
      );
      let before = energy();
      let moving = true;
      for (let step = 0; step < 960; step++) {
        moving = stepBag(bag, STEP, BAG_GRAVITY, 0);
        const after = energy();
        expect(after - before).toBeLessThan(total * 0.01);
        before = after;
      }
      expect(moving).toBe(false);
      for (const ball of balls) {
        expect(ball.x).toBeGreaterThan(SLED.bag.left + RADIUS - 1);
        expect(ball.x).toBeLessThan(SLED.bag.right - RADIUS + 1);
        expect(ball.y).toBeLessThan(RESTING[0].y + 0.5);
      }
      for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 2],
      ] as const) {
        const gap = Math.hypot(balls[a]!.x - balls[b]!.x, balls[a]!.y - balls[b]!.y);
        expect(gap).toBeGreaterThan(2 * RADIUS - 2);
      }
    }
  });
});

describe("a captain's gift box", () => {
  it("takes the captain in free fall, then shuts the lid", () => {
    const gift = newGift();
    const height = 46;
    choose(gift, true, false);
    const sounds: string[] = [];
    let landed = 0;
    for (let step = 1; step <= 600; step++) {
      stepGift(gift, height, STEP, (sound) => sounds.push(sound));
      if (!landed && sounds.length > 0) landed = step * STEP;
    }
    expect(landed).toBeCloseTo(Math.sqrt((2 * height) / GRAVITY), 1);
    expect(sounds[0]).toBe("land");
    expect(sounds.at(-1)).toBe("shut");
    expect(gift).toMatchObject({ drop: 1, lid: 0, moving: false });
  });

  it("lifts the captain back out when the choice changes", () => {
    const gift = newGift();
    choose(gift, true, true);
    choose(gift, false, false);
    for (let step = 0; step < 240; step++) stepGift(gift, 46, STEP);
    expect(gift).toMatchObject({ drop: 0, lid: null, moving: false });
  });
});

describe("a racing sled", () => {
  it("glides to a new place without overshoot and pitches gently", () => {
    const sled = newSled();
    stepSled(sled, 0, 0, 0, STEP);
    let furthest = 0;
    let steepest = 0;
    for (let step = 0; step < 1_200; step++) {
      stepSled(sled, 20, step * STEP * 52, 0, STEP);
      furthest = Math.max(furthest, sled.x!);
      steepest = Math.max(steepest, Math.abs(sled.pitch));
    }
    expect(sled.x).toBeCloseTo(20, 1);
    expect(furthest).toBeLessThan(20.05);
    expect(steepest).toBeLessThan(0.09);
  });
});
