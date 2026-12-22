import { GRAVITY, type Orientation, PODIUM, RESTING, SLED, type Point } from "./layout";
import { gust, launch } from "./physics/ornament";
import { type Paper, stepPaper } from "./physics/paper";
import type { World } from "./world";

/**
 * The winner's entrance on the result screen: the sled slides in and brakes, hops, and
 * throws its ornaments and a burst of confetti into the sky. The ornaments fall back into
 * the bag about three seconds after the start.
 */
export interface Celebration {
  seat: number;
  /** Bursts of confetti: three for the viewer's own win, one for anyone else's. */
  bursts: number;
  /** True until the art is loaded; the sled waits out of frame. */
  waiting: boolean;
  /** How far the sled still has to slide, how fast it does, and how hard it brakes. */
  distance: number;
  speed: number;
  braking: number;
  /** Seconds since the sled stopped. */
  stopped: number;
  /** Height of the hop, and the tilt of the sled on its runners. */
  hop: number;
  hopSpeed: number;
  pitch: number;
  pitchSpeed: number;
  /** Bursts so far. */
  burst: number;
  thrown: boolean;
  hopped: boolean;
}

export type CelebrationSound = "toss" | "pop" | "cheer";

const SLIDE_SECONDS = 0.8;
/** The sled rocks back first; it hops once the last ornament has left the bag. */
const THROW_AFTER = 0.14;
const BURST_EVERY = 0.5;
const PIECES = { first: 80, next: 45 };
/** In sled sprite pixels. */
const HOP_HEIGHT = 34;
const ROCKING = { rate: 15, damping: 0.32, lean: 0.022, landing: 0.35 };
/**
 * Each ornament flies lower than the one before it, so they come back one by one and never
 * meet in the air. Heights are fractions of the highest throw.
 */
const THROWS = [
  { height: 1, delay: 0 },
  { height: 0.54, delay: 0.08 },
  { height: 0.28, delay: 0.16 },
];
const HOP_AFTER = THROW_AFTER + THROWS.at(-1)!.delay;
/** Ornaments return to the bag just above its rim, in sled sprite pixels. */
const RETURN_HEIGHT = SLED.bag.mouth - SLED.bag.ball - 4;
/** Runner ends in sled sprite pixels from the middle of the sled. */
const RUNNERS = [-240, 190];
const MAX_POWDER = 150;

export function newCelebration(seat: number, own: boolean): Celebration {
  return {
    seat,
    bursts: own ? 3 : 1,
    waiting: true,
    distance: 0,
    speed: 0,
    braking: 0,
    stopped: 0,
    hop: 0,
    hopSpeed: 0,
    pitch: 0,
    pitchSpeed: 0,
    burst: 0,
    thrown: false,
    hopped: false,
  };
}

/** Sends the sled in from beyond the left edge of the window. */
export function enter(world: World, left: number, orientation: Orientation): void {
  const { celebration } = world;
  if (!celebration) return;
  const { x, scale } = PODIUM[orientation];
  celebration.waiting = false;
  celebration.distance = x - left + (SLED.width / 2) * scale;
  // Constant braking that brings it to rest exactly at its place.
  celebration.braking = (2 * celebration.distance) / SLIDE_SECONDS ** 2;
  celebration.speed = celebration.braking * SLIDE_SECONDS;
}

/** The sideways pull that braking has on the ornaments in the bag. */
export const bagInertia = ({ celebration }: World): number =>
  celebration && !celebration.waiting && celebration.speed > 0 ? celebration.braking * 0.4 : 0;

const spread = (amount: number) => (Math.random() * 2 - 1) * amount;

function throwOrnaments(world: World, seat: number, orientation: Orientation): void {
  const { x, y, scale, reach } = PODIUM[orientation];
  const onStage = (point: Point): Point => ({
    x: x + (point.x - SLED.anchor.x) * scale,
    y: y + (point.y - SLED.anchor.y) * scale,
  });
  const radius = SLED.bag.ball * scale;
  // The topmost ornament leaves first: nothing is in its way.
  const balls = world.bags[seat]!.map((ball, index) => ({ ball, index }))
    .filter(({ ball }) => ball !== null)
    .sort((a, b) => a.ball!.y - b.ball!.y);
  balls.forEach(({ ball, index }, order) => {
    const { height, delay } = THROWS[order]!;
    const from = onStage(ball!);
    const to = onStage({ x: RESTING[index]!.x, y: RETURN_HEIGHT });
    const top = Math.min(from.y, to.y) - reach * height;
    const fall = (height: number) => Math.sqrt((2 * (height - top)) / GRAVITY);
    const duration = fall(from.y) + fall(to.y);
    const turn = order % 2 === 0 ? 2 * Math.PI : -2 * Math.PI;
    world.flying.push({
      ...launch(from, to, duration),
      slot: ball!.slot,
      seat,
      index,
      delay,
      angle: ball!.angle,
      // One full turn, so that it comes back with its logo upright.
      spin: (turn - ball!.angle) / duration,
      fromRadius: radius,
      toRadius: radius,
    });
  });
  world.bags[seat] = world.bags[seat]!.map(() => null);
}

function throwConfetti(world: World, orientation: Orientation, pieces: number): void {
  const { x, y, scale, reach } = PODIUM[orientation];
  const size = reach / PODIUM.landscape.reach;
  const mouth = {
    x: x + ((SLED.bag.left + SLED.bag.right) / 2 - SLED.anchor.x) * scale,
    y: y + (SLED.bag.mouth - SLED.anchor.y) * scale,
  };
  for (let piece = 0; piece < pieces; piece++) {
    const direction = spread(0.75);
    const speed = reach * (2.5 + 6 * Math.random());
    const paper: Paper = {
      x: mouth.x + spread(60 * scale),
      y: mouth.y,
      vx: Math.sin(direction) * speed,
      vy: -Math.cos(direction) * speed,
      terminal: 24 + Math.random() * 12,
      width: (0.9 + Math.random() * 0.6) * size,
      height: (0.55 + Math.random() * 0.35) * size,
      angle: Math.random() * Math.PI,
      spin: spread(4),
      turn: Math.random() * Math.PI * 2,
      tumble: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 8),
      color: Math.random(),
      ground: y + (spread(0.5) + 0.05) * 14 * size,
      resting: false,
    };
    world.papers.push(paper);
  }
}

/** Snow thrown up by both ends of the runners. */
function sprayPowder(world: World, orientation: Orientation, forward: number, lift: number): void {
  const { x, y, scale } = PODIUM[orientation];
  const size = scale / 0.03;
  for (const end of RUNNERS) {
    if (world.puffs.length >= MAX_POWDER) return;
    world.puffs.push({
      x: x - world.celebration!.distance + (end + spread(30)) * scale,
      y: y - 0.3,
      vx: forward * (0.3 + Math.random() * 0.5) + spread(12) * size,
      vy: -(5 + Math.random() * lift) * size,
      drift: 0,
      gravity: 80 * size,
      elapsed: 0,
      duration: 0.3 + Math.random() * 0.4,
      radius: (0.35 + Math.random() * 0.55) * size,
      seat: world.celebration!.seat,
    });
  }
}

function slide(world: World, sled: Celebration, orientation: Orientation, dt: number): void {
  sled.speed = Math.max(0, sled.speed - sled.braking * dt);
  sled.distance = sled.speed ** 2 / (2 * sled.braking);
  if (Math.random() < dt * 90) sprayPowder(world, orientation, sled.speed, 16);
}

function rock(sled: Celebration, dt: number): void {
  const lean = sled.speed > 0 ? ROCKING.lean : 0;
  const { rate, damping } = ROCKING;
  sled.pitchSpeed -= (rate ** 2 * (sled.pitch - lean) + 2 * damping * rate * sled.pitchSpeed) * dt;
  sled.pitch += sled.pitchSpeed * dt;
}

function hop(world: World, sled: Celebration, orientation: Orientation, dt: number): void {
  if (sled.hop === 0 && sled.hopSpeed === 0) return;
  sled.hopSpeed -= GRAVITY * dt;
  sled.hop += sled.hopSpeed * dt;
  if (sled.hop > 0) return;
  sled.hop = 0;
  sled.hopSpeed = 0;
  sled.pitchSpeed += ROCKING.landing;
  for (let puff = 0; puff < 9; puff++) sprayPowder(world, orientation, 0, 20);
}

/** Advances the entrance; call it on the result screen only. */
export function stepCelebration(
  world: World,
  orientation: Orientation,
  dt: number,
  play: (sound: CelebrationSound) => void,
): void {
  const wind = 5 * gust(world.time, 0);
  for (const paper of world.papers) stepPaper(paper, wind, dt);

  const sled = world.celebration;
  if (!sled || sled.waiting) return;
  rock(sled, dt);
  if (sled.speed > 0) {
    slide(world, sled, orientation, dt);
    return;
  }
  sled.stopped += dt;
  hop(world, sled, orientation, dt);

  if (!sled.thrown && sled.stopped >= THROW_AFTER) {
    sled.thrown = true;
    throwOrnaments(world, sled.seat, orientation);
    play("toss");
    if (sled.bursts > 1) play("cheer");
  }
  if (!sled.hopped && sled.stopped >= HOP_AFTER) {
    sled.hopped = true;
    sled.hopSpeed = Math.sqrt(2 * GRAVITY * HOP_HEIGHT * PODIUM[orientation].scale);
  }
  if (sled.burst < sled.bursts && sled.stopped >= THROW_AFTER + sled.burst * BURST_EVERY) {
    throwConfetti(world, orientation, sled.burst === 0 ? PIECES.first : PIECES.next);
    sled.burst++;
    play("pop");
  }

  const still = Math.abs(sled.pitch) < 0.0005 && Math.abs(sled.pitchSpeed) < 0.01;
  if (sled.hopped && sled.burst === sled.bursts && sled.hop === 0 && still) {
    world.celebration = null;
  }
}
