import {
  GIFTS,
  GIFT_SPRITE,
  GRAVITY,
  HANGERS,
  type Orientation,
  PODIUM,
  SLED,
  bagMouth,
  rivalSlot,
  sledPoint,
  sledScale,
} from "./layout";
import { type SceneModel, picksOf } from "./model";
import { movingBall, stepBag } from "./physics/bag";
import { choose, stepGift } from "./physics/gift";
import { fly, gust, launch, shakeNeighbours, swing } from "./physics/ornament";
import { TRACK_SPEED, stepSled } from "./physics/sled";
import {
  COAST_BRAKING,
  FINISH_LAID_SECONDS,
  SLED_NOSE,
  START,
  laneOf,
  raceScaleFor,
  seatLane,
  secondsLeft,
} from "./track";
import type { FlyingOrnament, World } from "./world";
import { settle } from "./world";

export type SceneSound = "clink" | "tink" | "lid" | "toss" | "splat";
type Play = (sound: SceneSound) => void;

const THROW_SECONDS = { landscape: 0.85, portrait: 0.72 } as const;
const SNOWBALL_SECONDS = 0.62;
const MAX_SNOWBALLS = 3;
const MAX_PUFFS = 150;
const FLARE_SECONDS = 2;
/** How far out of frame a newly seated sled starts. */
const ARRIVAL_DISTANCE = 46;
const HARD_IMPACT = 450;
const SOFT_IMPACT = 110;

/** On a phone only one bag is on screen; the other seats are rows of slots. */
export const heroSeat = (model: SceneModel) => model.me ?? 0;

const shownOnStage = (seat: number, model: SceneModel, orientation: Orientation) =>
  orientation === "landscape" || seat === heroSeat(model);

/** Where a pick flies to: the mouth of the seat's bag, or its slot in the phone's list. */
function destination(model: SceneModel, seat: number, index: number, orientation: Orientation) {
  if (shownOnStage(seat, model, orientation)) return bagMouth(seat, index, orientation);
  const hero = heroSeat(model);
  return rivalSlot(seat < hero ? seat : seat - 1, index);
}

/** Throws a freshly picked ornament from the tree into its seat's bag. */
export function throwPick(
  world: World,
  model: SceneModel,
  pick: { slot: number; seat: number; index: number },
  orientation: Orientation,
): void {
  const hangers = HANGERS[orientation];
  const hanger = hangers[pick.slot]!;
  shakeNeighbours(world.hung, hangers, pick.slot);
  world.flare = { x: hanger.x, y: hanger.y, elapsed: 0 };
  const target = destination(model, pick.seat, pick.index, orientation);
  const flight = launch(hanger, target, THROW_SECONDS[orientation]);
  world.flying.push({
    ...flight,
    ...pick,
    angle: world.hung[pick.slot]!.angle,
    spin: Math.max(-7, Math.min(7, flight.vx / 9)),
    fromRadius: hanger.r,
    toRadius: sledScale(orientation) * SLED.bag.ball,
  });
}

/** Hands a landing ornament to the bag, keeping its motion. */
function land(world: World, flight: FlyingOrnament, model: SceneModel, orientation: Orientation) {
  if (!shownOnStage(flight.seat, model, orientation)) {
    settle(world, flight.slot, flight.seat, flight.index);
    return;
  }
  const scale = sledScale(orientation);
  const sled = sledPoint(flight.seat, orientation);
  world.bags[flight.seat]![flight.index] = movingBall(flight.slot, {
    x: clamp((flight.x - sled.x) / scale + SLED.anchor.x, 134, 226),
    y: Math.min(SLED.bag.mouth, (flight.y - sled.y) / scale + SLED.anchor.y),
    // The sack's rim takes most of the sideways speed.
    vx: (flight.vx / scale) * 0.25,
    vy: Math.min(1500, flight.vy / scale),
    angle: flight.angle,
    spin: flight.spin,
  });
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function arrive(world: World, seat: number, fromLeft: boolean): void {
  world.arrivals[seat] = { offset: fromLeft ? -ARRIVAL_DISTANCE : ARRIVAL_DISTANCE, speed: 0 };
}

/** The winner's tokens drop into the bag one after another. */
export function dropWinnings(world: World, seat: number): void {
  world.bags[seat] = world.bags[seat]!.map(
    (ball, index) =>
      ball &&
      movingBall(ball.slot, {
        x: 180 + (index - 1) * 22,
        y: -260 - index * 170,
        vx: 0,
        vy: 0,
        angle: ball.angle,
        spin: (index - 1) * 2,
      }),
  );
}

export function chooseGift(world: World, index: number | null, instantly: boolean): void {
  world.gifts.forEach((gift, position) => {
    const chosen = position === index;
    if (gift.chosen !== chosen) choose(gift, chosen, instantly);
  });
}

const giftHeight = (orientation: Orientation) => {
  const { base, top, scale } = GIFTS[orientation];
  return base + (GIFT_SPRITE.rest - GIFT_SPRITE.base.y) * scale - top;
};

/** Throws a snowball between two racing sleds. Returns false if it cannot be thrown now. */
export function throwSnowball(
  world: World,
  model: SceneModel,
  from: number,
  to: number,
  orientation: Orientation,
): boolean {
  const thrower = world.sleds[from]?.x;
  const target = world.sleds[to]?.x;
  if (from === to || thrower == null || target == null) return false;
  if (world.snowballs.length >= MAX_SNOWBALLS) return false;
  const near = seatLane(from, model.me, orientation);
  const far = seatLane(to, model.me, orientation);
  const flight = launch(
    { x: near.cx + (thrower + 3) * near.scale, y: near.y - 6 * near.scale },
    { x: far.cx + (target + 2.5) * far.scale, y: far.y - 7 * far.scale },
    SNOWBALL_SECONDS,
  );
  world.snowballs.push({ ...flight, from, to, radius: 1.05 * near.scale });
  return true;
}

/**
 * Lays the finish line on the snow shortly before the bell, where the leading sled will be
 * when it rings. From there on the line moves only with the ground. Once a sled has crossed
 * it, the field coasts to a stop. Returns how hard it is braking.
 */
function stepFinish(world: World, endsAt: number | null, dt: number): number {
  const racing = world.groundSpeed === TRACK_SPEED;
  if (racing) {
    const nose = Math.max(...world.sleds.map((sled) => sled.x ?? -Infinity)) + SLED_NOSE;
    const front = world.camera + nose;
    if (world.finishLine === null) {
      const seconds = secondsLeft(endsAt);
      if (seconds > FINISH_LAID_SECONDS || front === -Infinity) return 0;
      world.finishLine = front + TRACK_SPEED * seconds;
    }
    if (front < world.finishLine) return 0;
  }
  if (world.groundSpeed === 0) return 0;
  world.groundSpeed = Math.max(0, world.groundSpeed - COAST_BRAKING * dt);
  return COAST_BRAKING;
}

/** Takes the finish line up again, unless the sleds have reached it. */
export function clearFinish(world: World): void {
  if (world.groundSpeed === TRACK_SPEED) world.finishLine = null;
}

export function stepRace(
  world: World,
  model: SceneModel,
  orientation: Orientation,
  dt: number,
  onHit: (from: number, to: number) => void,
  onImpact: (speed: number) => void,
): void {
  world.camera += world.groundSpeed * dt;
  const braking = stepFinish(world, model.endsAt, dt);
  const parked = world.groundSpeed === 0;
  const roughness = world.groundSpeed / TRACK_SPEED;
  const scale = raceScaleFor(model.totals, orientation);
  world.raceScale =
    world.raceScale === null ? scale : world.raceScale + (scale - world.raceScale) * 0.015;

  model.names.forEach((_, seat) => {
    const sled = world.sleds[seat]!;
    const place = START[orientation] + world.raceScale! * (model.totals[seat] ?? 0);
    const target = parked ? (sled.x ?? place) : place;
    const laneIndex = laneOf(seat, model.me);
    stepSled(sled, target, world.camera, laneIndex, dt);

    // Inside a moving bag ornaments feel the sled's acceleration and the rough snow.
    const pixels = 660 / 17.4;
    const acceleration = sled.acceleration - braking;
    const push = -acceleration * pixels * 0.55 + (Math.random() - 0.5) * 60 * roughness;
    stepBag(world.bags[seat]!, dt, GRAVITY * 0.62 * pixels, push, onImpact);
    raisePowder(world, model, seat, orientation, dt);
  });

  world.snowballs = world.snowballs.filter((ball) => {
    if (fly(ball, dt)) return true;
    const sled = world.sleds[ball.to]!;
    sled.kick += ball.vx > 0 ? 9 : -9;
    sled.pitch += 0.05;
    burst(world, ball, seatLane(ball.to, model.me, orientation).scale);
    onHit(ball.from, ball.to);
    return false;
  });
}

function raisePowder(
  world: World,
  model: SceneModel,
  seat: number,
  orientation: Orientation,
  dt: number,
): void {
  const sled = world.sleds[seat]!;
  const speed = (world.groundSpeed + sled.speed) / TRACK_SPEED;
  if (Math.random() >= dt * 34 * speed || world.puffs.length >= MAX_PUFFS) return;
  const { cx, y, scale, size } = seatLane(seat, model.me, orientation);
  const runners = [
    { offset: -7.4, lift: 1 },
    { offset: 4.6, lift: 0.7 },
  ];
  for (const { offset, lift } of runners) {
    world.puffs.push({
      x: cx + sled.x! * scale + offset * size,
      y: y - 0.2,
      vx: (4 + Math.random() * 9) * size,
      vy: -(5 + Math.random() * 13 * lift) * size,
      drift: world.groundSpeed * 0.55 * scale,
      gravity: 92 * size,
      elapsed: 0,
      duration: 0.3 + Math.random() * 0.35,
      radius: (0.28 + Math.random() * 0.5) * size,
      seat,
    });
  }
}

function burst(world: World, at: { x: number; y: number; to: number }, scale: number): void {
  for (let index = 0; index < 26; index++) {
    const direction = Math.random() * Math.PI * 2;
    const speed = 6 + Math.random() * 20;
    world.puffs.push({
      x: at.x,
      y: at.y,
      vx: Math.cos(direction) * speed * scale,
      vy: Math.sin(direction) * speed * scale - 6,
      drift: 6,
      gravity: 92 * scale,
      elapsed: 0,
      duration: 0.4 + Math.random() * 0.5,
      radius: (0.4 + Math.random() * 0.8) * scale,
      seat: at.to,
    });
  }
}

function stepSnow(world: World, racing: boolean, dt: number): void {
  const wind = 7 * gust(world.time, 0);
  for (const flake of world.snow) {
    const sway = 2.2 * Math.sin(2.1 * world.time + flake.phase);
    // Racing past the flakes sweeps them backwards.
    const sideways = (wind * 1.1 + sway - (racing ? 30 : 0)) * flake.z;
    flake.x += (sideways * dt) / 100;
    flake.y += (17 * flake.z * dt) / 100;
    flake.x -= Math.floor(flake.x);
    flake.y -= Math.floor(flake.y);
  }
  world.puffs = world.puffs.filter((puff) => {
    puff.elapsed += dt;
    puff.vy += puff.gravity * dt;
    const drag = Math.exp(-2.4 * dt);
    puff.vx *= drag;
    puff.vy *= drag;
    puff.x += (puff.vx - puff.drift) * dt;
    puff.y += puff.vy * dt;
    return puff.elapsed < puff.duration;
  });
}

/** Advances the whole world by one fixed step. */
export function step(
  world: World,
  model: SceneModel,
  orientation: Orientation,
  dt: number,
  play: Play,
  onHit: (from: number, to: number) => void,
): void {
  world.time += dt;
  if (model.pack) world.dealtFor += dt;
  if (world.flare && (world.flare.elapsed += dt) > FLARE_SECONDS) world.flare = null;
  const onImpact = (speed: number) => {
    if (speed > HARD_IMPACT) play("clink");
    else if (speed > SOFT_IMPACT) play("tink");
  };

  if (model.phase === "tree") {
    HANGERS[orientation].forEach((hanger, slot) =>
      swing(world.hung[slot]!, hanger, world.time, dt),
    );
    for (const arrival of world.arrivals) {
      if (arrival.offset === 0) continue;
      // Critically damped: glides in and stops without passing its place.
      arrival.speed += (-6.25 * arrival.offset - 5 * arrival.speed) * dt;
      arrival.offset += arrival.speed * dt;
      if (Math.abs(arrival.offset) < 0.01 && Math.abs(arrival.speed) < 0.05) arrival.offset = 0;
    }
  }

  world.flying = world.flying.filter((flight) => {
    flight.angle += flight.spin * dt;
    if (fly(flight, dt)) return true;
    land(world, flight, model, orientation);
    return false;
  });

  if (model.phase === "race") {
    stepRace(world, model, orientation, dt, onHit, onImpact);
  } else {
    const scale = model.phase === "podium" ? PODIUM[orientation].scale : sledScale(orientation);
    for (const bag of world.bags) {
      if (bag.some((ball) => ball && !ball.resting)) stepBag(bag, dt, GRAVITY / scale, 0, onImpact);
    }
  }
  if (model.phase === "gifts") {
    for (const gift of world.gifts) {
      stepGift(gift, giftHeight(orientation), dt, (sound) =>
        play(sound === "land" ? "clink" : "lid"),
      );
    }
  }
  stepSnow(world, model.phase === "race", dt);
}

/** Whether something other than the ambient lights and snow is moving. */
export const isBusy = (world: World, model: SceneModel): boolean =>
  model.phase === "race" ||
  world.flying.length > 0 ||
  world.arrivals.some((arrival) => arrival.offset !== 0) ||
  world.gifts.some((gift) => gift.moving) ||
  world.bags.some((bag) => bag.some((ball) => ball && !ball.resting)) ||
  (model.pack !== null && world.dealtFor < 2);

/** The index of the viewer's captain among their picks, or null. */
export function captainIndex(model: SceneModel): number | null {
  if (model.me === null || model.captain === null) return null;
  const index = picksOf(model, model.me).indexOf(model.captain);
  return index === -1 ? null : index;
}
