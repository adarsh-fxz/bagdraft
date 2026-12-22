/** A racing sled, in track units ahead of the camera. */
export interface Sled {
  /** Null until the race places it. */
  x: number | null;
  speed: number;
  acceleration: number;
  /** Height over a bump and tilt along the slope. */
  heave: number;
  pitch: number;
  /** Extra speed waiting to be applied, from a snowball hit. */
  kick: number;
}

/** How fast the ground passes under the camera, in track units per second. */
export const TRACK_SPEED = 52;

const SPRING = 4.4;
const DAMPING = 4.2;
const MAX_ACCELERATION = 90;
const SUSPENSION = 22;
const REAR_RUNNER = -6;
const FRONT_RUNNER = 5;
const RUNNER_LENGTH = 11;

export const newSled = (): Sled => ({
  x: null,
  speed: 0,
  acceleration: 0,
  heave: 0,
  pitch: 0,
  kick: 0,
});

/** Height of the snow at a point along a lane. */
const bump = (position: number, lane: number) =>
  0.17 * Math.sin(position * 0.26 + lane * 2.3) +
  0.08 * Math.sin(position * 0.71 + lane * 4.1) +
  0.03 * Math.sin(position * 1.9 + lane);

/** Pulls a sled to `target` without overshoot and rides it over the bumps in its lane. */
export function stepSled(
  sled: Sled,
  target: number,
  camera: number,
  lane: number,
  dt: number,
): void {
  sled.x ??= target;
  const pull = SPRING * (target - sled.x) - DAMPING * sled.speed;
  sled.speed += pull * dt + sled.kick;
  sled.kick = 0;
  sled.x += sled.speed * dt;
  sled.acceleration = Math.max(-MAX_ACCELERATION, Math.min(MAX_ACCELERATION, pull));

  const rear = bump(camera + sled.x + REAR_RUNNER, lane);
  const front = bump(camera + sled.x + FRONT_RUNNER, lane);
  const follow = 1 - Math.exp(-SUSPENSION * dt);
  sled.heave += ((rear + front) / 2 - sled.heave) * follow;
  sled.pitch += (Math.atan2(rear - front, RUNNER_LENGTH) - sled.pitch) * follow;
}
