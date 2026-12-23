import type { Celebration } from "./celebrate";
import { type Bag, newBag, restingBall } from "./physics/bag";
import { type Gift, newGift } from "./physics/gift";
import type { Flight, Pendulum } from "./physics/ornament";
import type { Paper } from "./physics/paper";
import { type Sled, TRACK_SPEED, newSled } from "./physics/sled";

/** A picked ornament on its way to a bag. */
export interface FlyingOrnament extends Flight {
  slot: number;
  seat: number;
  index: number;
  /** Seconds until it leaves the hand. */
  delay: number;
  angle: number;
  spin: number;
  /** Radius when it leaves the tree and when it reaches the bag. */
  fromRadius: number;
  toRadius: number;
}

export interface Snowball extends Flight {
  from: number;
  to: number;
  radius: number;
}

/** Powder snow from a runner or a snowball. */
export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Speed at which the camera leaves it behind. */
  drift: number;
  gravity: number;
  elapsed: number;
  duration: number;
  radius: number;
  /** The lane it is drawn in. */
  seat: number;
}

/** Positions are fractions of the visible window, so a resize never leaves gaps. */
export interface Snowflake {
  x: number;
  y: number;
  /** Nearness: closer flakes are larger and fall faster. */
  z: number;
  phase: number;
}

export interface World {
  time: number;
  hung: Pendulum[];
  /** Seconds since the pack was dealt; ornaments appear one after another. */
  dealtFor: number;
  bags: Bag[];
  flying: FlyingOrnament[];
  /** Sideways distance each sled still has to travel to its place beside the tree. */
  arrivals: { offset: number; speed: number }[];
  gifts: Gift[];
  sleds: Sled[];
  camera: number;
  /** How fast the ground passes under the camera, in track units per second. */
  groundSpeed: number;
  /** Where the finish line lies on the ground; null until the race is over. */
  finishLine: number | null;
  /** Track units per percent of return; follows the spread of the field. */
  raceScale: number | null;
  snowballs: Snowball[];
  puffs: Puff[];
  /** The winner's entrance on the result screen, while it lasts. */
  celebration: Celebration | null;
  papers: Paper[];
  snow: Snowflake[];
  /** The tree lights flare where an ornament was picked. */
  flare: { x: number; y: number; elapsed: number } | null;
}

const SEATS = 6;
const SLOTS = 18;
const FLAKES = 64;
/** Long enough that every ornament has already appeared. */
export const DEAL_FINISHED = 60;

/** A small repeatable random sequence: the same snowfall on every visit. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

export function newWorld(): World {
  const random = sequence(11);
  return {
    time: 3,
    hung: Array.from({ length: SLOTS }, (_, slot) => ({
      angle: 0.02 * Math.sin(slot * 2.1),
      velocity: 0,
    })),
    dealtFor: 0,
    bags: Array.from({ length: SEATS }, newBag),
    flying: [],
    arrivals: Array.from({ length: SEATS }, () => ({ offset: 0, speed: 0 })),
    gifts: Array.from({ length: 3 }, newGift),
    sleds: Array.from({ length: SEATS }, newSled),
    camera: 31,
    groundSpeed: TRACK_SPEED,
    finishLine: null,
    raceScale: null,
    snowballs: [],
    puffs: [],
    celebration: null,
    papers: [],
    snow: Array.from({ length: FLAKES }, () => ({
      x: random(),
      y: random(),
      z: 0.5 + random() * random() * 2.1,
      phase: random() * Math.PI * 2,
    })),
    flare: null,
  };
}

/** Puts an ornament straight into its resting place, without a throw. */
export function settle(world: World, slot: number, seat: number, index: number): void {
  world.bags[seat]![index] = restingBall(slot, index);
}

/** Takes every picked ornament out of the bags and out of the air. */
export function emptyBags(world: World): void {
  world.bags = world.bags.map(newBag);
  world.flying = [];
}
