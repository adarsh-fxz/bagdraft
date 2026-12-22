import { GRAVITY } from "../layout";

/** A gift box that a captain drops into before its lid falls shut. */
export interface Gift {
  chosen: boolean;
  /** The captain's fall: 0 hangs above the box, 1 rests inside. */
  drop: number;
  dropSpeed: number;
  /** The lid's height: 1 is lifted, 0 is shut, null while there is no lid. */
  lid: number | null;
  lidSpeed: number;
  moving: boolean;
}

export type GiftSound = "land" | "shut";

const LID_TRAVEL = 16;
const BALL_BOUNCE = 0.28;
const LID_BOUNCE = 0.22;
const LIFT_RATE = 9;

export const newGift = (): Gift => ({
  chosen: false,
  drop: 0,
  dropSpeed: 0,
  lid: null,
  lidSpeed: 0,
  moving: false,
});

export function choose(gift: Gift, chosen: boolean, instantly: boolean): void {
  gift.chosen = chosen;
  gift.dropSpeed = 0;
  gift.lidSpeed = 0;
  gift.lid = null;
  gift.moving = !instantly;
  if (instantly) {
    gift.drop = chosen ? 1 : 0;
    gift.lid = chosen ? 0 : null;
  }
}

/** `height` is the distance from the hanging captain to its place in the box. */
export function stepGift(
  gift: Gift,
  height: number,
  dt: number,
  onSound: (sound: GiftSound) => void = () => {},
): void {
  if (!gift.moving) return;
  if (!gift.chosen) {
    gift.drop -= gift.drop * (1 - Math.exp(-LIFT_RATE * dt));
    if (gift.drop < 0.004) {
      gift.drop = 0;
      gift.moving = false;
    }
    return;
  }
  if (gift.drop < 1 || gift.dropSpeed < 0) {
    gift.dropSpeed += (GRAVITY / height) * dt;
    gift.drop += gift.dropSpeed * dt;
    if (gift.drop < 1) return;
    gift.drop = 1;
    const bounces = gift.dropSpeed > 0.5;
    if (bounces) onSound("land");
    gift.dropSpeed = bounces ? -gift.dropSpeed * BALL_BOUNCE : 0;
    return;
  }
  if (gift.lid === null) {
    gift.lid = 1;
    return;
  }
  gift.lidSpeed += (GRAVITY / LID_TRAVEL) * dt;
  gift.lid -= gift.lidSpeed * dt;
  if (gift.lid > 0) return;
  gift.lid = 0;
  if (gift.lidSpeed > 0.6) {
    gift.lidSpeed *= -LID_BOUNCE;
    onSound("shut");
  } else {
    gift.lidSpeed = 0;
    gift.moving = false;
  }
}
