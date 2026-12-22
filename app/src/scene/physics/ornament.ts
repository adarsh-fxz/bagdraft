import { GRAVITY, type Hanger, type Point } from "../layout";

/** An ornament on the tree: a physical pendulum. */
export interface Pendulum {
  angle: number;
  velocity: number;
}

/** Distance from the hook to the ball's centre, relative to its radius. */
const HOOK_LENGTH = 4.3 / 3.1;
const SWING_DAMPING = 0.8;
const WIND_FORCE = 7;

/** Wind as a sum of slow waves between -1 and 1; `phase` makes it differ across the tree. */
export const gust = (time: number, phase: number) =>
  0.5 *
  (Math.sin(0.7 * time + phase) +
    0.6 * Math.sin(1.9 * time + 1.3 * phase) +
    0.3 * Math.sin(4.3 * time + 2 * phase));

/** Length of the simple pendulum that swings like a solid ball of radius `r` on its hook. */
export function pendulumLength(r: number): number {
  const hook = HOOK_LENGTH * r;
  return hook + (0.4 * r * r) / hook;
}

export function swing(ornament: Pendulum, hanger: Hanger, time: number, dt: number): void {
  const length = pendulumLength(hanger.r);
  const wind = WIND_FORCE * gust(time, hanger.x * 0.05);
  const acceleration =
    -(GRAVITY / length) * Math.sin(ornament.angle) +
    (wind / length) * Math.cos(ornament.angle) -
    SWING_DAMPING * ornament.velocity;
  ornament.velocity += acceleration * dt;
  ornament.angle += ornament.velocity * dt;
}

/** Picking an ornament shakes its neighbours, the closest ones the most. */
export function shakeNeighbours(
  ornaments: readonly Pendulum[],
  hangers: readonly Hanger[],
  picked: number,
): void {
  const from = hangers[picked]!;
  hangers.forEach((hanger, slot) => {
    if (slot === picked) return;
    const distance = Math.hypot(hanger.x - from.x, hanger.y - from.y);
    if (distance >= 16) return;
    ornaments[slot]!.velocity += (Math.sign(hanger.x - from.x) || 1) * (1.5 / (1 + distance / 4));
  });
}

/** Something thrown: it follows a parabola and arrives after `duration` seconds. */
export interface Flight extends Point {
  vx: number;
  vy: number;
  elapsed: number;
  duration: number;
}

/** The one throw that takes an object from `from` to `to` in `duration` seconds. */
export function launch(from: Point, to: Point, duration: number): Flight {
  return {
    x: from.x,
    y: from.y,
    vx: (to.x - from.x) / duration,
    vy: (to.y - from.y) / duration - 0.5 * GRAVITY * duration,
    elapsed: 0,
    duration,
  };
}

/** Advances a flight exactly along its parabola. Returns false once it has arrived. */
export function fly(flight: Flight, dt: number): boolean {
  flight.elapsed += dt;
  flight.x += flight.vx * dt;
  flight.y += flight.vy * dt + 0.5 * GRAVITY * dt * dt;
  flight.vy += GRAVITY * dt;
  return flight.elapsed < flight.duration;
}
