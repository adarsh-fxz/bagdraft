import { RESTING, SLED } from "../layout";

/** An ornament inside a bag, in sled sprite pixels. */
export interface BagBall {
  /** Pack slot of the token. */
  slot: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  resting: boolean;
  /** Where the ball last moved from, and for how long it has stayed there. */
  stillX: number;
  stillY: number;
  stillFor: number;
}

export type Bag = (BagBall | null)[];

export const newBag = (): Bag => [null, null, null];

const { left, right, floor, ball: RADIUS } = SLED.bag;
const RESTITUTION = 0.32;
/** Impacts slower than this do not bounce, so a pile settles instead of buzzing. */
const BOUNCE_SPEED = 60;
const FLOOR_FRICTION = 0.985;
const ROLLING_GRIP = 0.06;
const SPIN_DAMPING = 1.6;
const STILL_DISTANCE = 1.2;
const STILL_SECONDS = 0.4;
/** The walls start below the mouth of the bag. */
const WALL_TOP = 60;
const SUBSTEPS = 2;

const RESTING_ANGLES = [-0.12, 0.16, 0.05];

export function restingBall(slot: number, index: number): BagBall {
  const { x, y } = RESTING[index]!;
  return {
    slot,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: RESTING_ANGLES[index]!,
    spin: 0,
    resting: true,
    stillX: x,
    stillY: y,
    stillFor: 0,
  };
}

export function movingBall(
  slot: number,
  motion: Pick<BagBall, "x" | "y" | "vx" | "vy" | "angle" | "spin">,
): BagBall {
  return { slot, ...motion, resting: false, stillX: Infinity, stillY: Infinity, stillFor: 0 };
}

function moveBall(ball: BagBall, gravity: number, push: number, dt: number, onImpact: Impact) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt + 0.5 * gravity * dt * dt;
  ball.vx += push * dt;
  ball.vy += gravity * dt;
  ball.angle += ball.spin * dt;

  if (ball.y > WALL_TOP) {
    if (ball.x < left + RADIUS) {
      ball.x = left + RADIUS;
      if (ball.vx < 0) ball.vx *= -RESTITUTION;
    }
    if (ball.x > right - RADIUS) {
      ball.x = right - RADIUS;
      if (ball.vx > 0) ball.vx *= -RESTITUTION;
    }
  }
  if (ball.y > floor - RADIUS) {
    ball.y = floor - RADIUS;
    if (ball.vy > BOUNCE_SPEED) {
      onImpact(ball.vy);
      ball.vy *= -RESTITUTION;
    } else if (ball.vy > 0) {
      ball.vy = 0;
    }
    ball.vx *= FLOOR_FRICTION;
    ball.spin += (ball.vx / RADIUS - ball.spin) * ROLLING_GRIP;
  }
}

function collide(a: BagBall, b: BagBall, onImpact: Impact) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1;
  const overlap = 2 * RADIUS - distance;
  if (overlap <= 0) return;
  const nx = dx / distance;
  const ny = dy / distance;
  a.x -= (nx * overlap) / 2;
  a.y -= (ny * overlap) / 2;
  b.x += (nx * overlap) / 2;
  b.y += (ny * overlap) / 2;

  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return;
  const hard = closing < -BOUNCE_SPEED;
  if (hard) onImpact(-closing);
  // Equal masses share the impulse.
  const impulse = (-(1 + (hard ? RESTITUTION : 0)) * closing) / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  a.resting = false;
  b.resting = false;
}

type Impact = (speed: number) => void;

/**
 * Advances the ornaments in one bag. `push` is a sideways acceleration, such as the
 * bag's inertia when its sled speeds up. Returns whether anything still moves.
 */
export function stepBag(
  bag: Bag,
  dt: number,
  gravity: number,
  push: number,
  onImpact: Impact = () => {},
): boolean {
  const balls = bag.filter((ball) => ball !== null);
  for (let substep = 0; substep < SUBSTEPS; substep++) {
    for (const ball of balls) {
      if (ball.resting && push === 0) continue;
      ball.resting = false;
      moveBall(ball, gravity, push, dt / SUBSTEPS, onImpact);
    }
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) collide(balls[i]!, balls[j]!, onImpact);
    }
  }

  for (const ball of balls) {
    ball.spin *= 1 - SPIN_DAMPING * dt;
    const still = Math.hypot(ball.x - ball.stillX, ball.y - ball.stillY) < STILL_DISTANCE;
    if (push !== 0 || !still) {
      ball.stillFor = 0;
      ball.stillX = ball.x;
      ball.stillY = ball.y;
      continue;
    }
    ball.stillFor += dt;
    if (ball.stillFor > STILL_SECONDS) {
      ball.resting = true;
      ball.vx = ball.vy = ball.spin = 0;
    }
  }
  return balls.some((ball) => !ball.resting);
}
