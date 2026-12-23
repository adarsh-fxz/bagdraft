import { chainNow } from "@/lib/clock";

import type { Orientation } from "./layout";
import { TRACK_SPEED } from "./physics/sled";

/** Six lanes seen in perspective: lane 0 is nearest the camera, lane 5 the farthest. */
export interface Lane {
  /** Ground line in stage units. */
  y: number;
  /** Stage units per track unit along this lane. */
  scale: number;
  /** Size of the sled in this lane. */
  size: number;
  /** Stage position of the camera's centre. */
  cx: number;
}

export const LANES = 6;

/** The start line sits this far from the camera's centre, in track units. */
export const START = { landscape: -17, portrait: -4 } as const;

/** The strip of the window the track fills, and how much it is squeezed to fit. */
export const TRACK_VIEW = {
  landscape: { cx: 50, top: 0, stretch: 1, zoom: 1 },
  portrait: { cx: 14.5, top: 50.6 - 80 * 0.55, stretch: 0.55, zoom: 0.58 },
} as const;

/** Sled sprite scale at size 1: 17.4 stage units long. */
export const RACE_SLED_SCALE = 17.4 / 660;

/** Horizontal scale of the ground at a height on the track image: smaller further away. */
export const depthScale = (y: number) => 0.8 + 0.3 * Math.max(0, Math.min(1, (y - 26) / 64));

/** Maps a height on the track image to the stage. */
export const trackY = (y: number, orientation: Orientation) =>
  TRACK_VIEW[orientation].top + y * TRACK_VIEW[orientation].stretch;

export function laneAt(index: number, orientation: Orientation): Lane {
  const y = 80 - 10 * index;
  const scale = depthScale(y);
  return orientation === "portrait"
    ? { y: 50.6 - 5.5 * index, scale: scale * 0.58, size: scale * 0.47, cx: 14.5 }
    : { y, scale, size: scale * 0.865, cx: 50 };
}

/** The viewer races in the nearest lane; everyone else keeps their seat order behind. */
export function laneOf(seat: number, me: number | null): number {
  if (seat === me) return 0;
  const behind = Array.from({ length: LANES }, (_, index) => index).filter((index) => index !== me);
  return LANES - 1 - behind.indexOf(seat);
}

/** The lane where a sled is drawn. */
export const seatLane = (seat: number, me: number | null, orientation: Orientation) =>
  laneAt(laneOf(seat, me), orientation);

/** Room for the field on either side of the start line, in track units. */
const ROOM = {
  landscape: { ahead: 44, behind: 17, max: 420 },
  portrait: { ahead: 25, behind: 10, max: 280 },
} as const;
/** Moves smaller than this keep a small lead small at the start of a race. */
const MIN_SPREAD = { ahead: 0.12, behind: 0.08 };

/** Track units per percent of return, so that the whole field stays in view. */
export function raceScaleFor(totals: readonly number[], orientation: Orientation): number {
  const { ahead, behind, max } = ROOM[orientation];
  const best = Math.max(MIN_SPREAD.ahead, ...totals);
  const worst = Math.max(MIN_SPREAD.behind, ...totals.map((total) => -total));
  return Math.min(max, ahead / best, behind / worst);
}

const TICK_STEPS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10];

/** Distance between % marks: the smallest round step that leaves room for its label. */
export function tickStep(pixelsPerPercent: number, minGap: number): number {
  return TICK_STEPS.find((step) => step * pixelsPerPercent > minGap) ?? 10;
}

/** "+0.05%": as many decimals as the step needs. */
export function tickLabel(value: number, step: number): string {
  const decimals = step < 0.1 || step === 0.25 ? 2 : step < 1 ? 1 : 0;
  const sign = value > 0 ? "+" : "−";
  return `${sign}${Math.abs(value).toFixed(decimals)}%`;
}

/** From a racing sled's centre to the front of its runners, in track units. */
export const SLED_NOSE = 7.5;
/**
 * The finish line is laid on the snow once the result is known, still out of view, and the
 * leading sled reaches it this much later. By then every sled is where its final score
 * puts it, so nothing changes any more after the line.
 */
export const FINISH_APPROACH_SECONDS = 2.4;
/** After the finish the field coasts this far: enough for the last sled to cross as well. */
const COAST_DISTANCE = 78;
/** Slows the ground from racing speed to a stop over that distance. */
export const COAST_BRAKING = TRACK_SPEED ** 2 / (2 * COAST_DISTANCE);

/** Seconds until the race ends, on the chain's clock. */
export const secondsLeft = (endsAt: number | null) =>
  endsAt === null ? Infinity : Math.max(0, endsAt - chainNow());
