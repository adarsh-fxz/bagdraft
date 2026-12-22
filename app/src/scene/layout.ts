/**
 * Where everything stands on the stage, in stage units. The stage is 144 x 90 units, or
 * 39 x 84.4 in portrait, and both sit on the bottom edge of the window.
 */
export interface Point {
  x: number;
  y: number;
}

export interface Hanger extends Point {
  /** Radius of the ornament that hangs here. */
  r: number;
}

export type Orientation = "landscape" | "portrait";

/** Same as the `portrait` variant in globals.css: windows up to nearly square stand upright. */
export const PORTRAIT_QUERY = "(max-aspect-ratio: 23 / 20)";

export const orientationNow = (): Orientation =>
  matchMedia(PORTRAIT_QUERY).matches ? "portrait" : "landscape";

export function watchOrientation(onChange: () => void): () => void {
  const list = matchMedia(PORTRAIT_QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

export const STAGE = {
  landscape: { width: 144, height: 90 },
  portrait: { width: 39, height: 84.4 },
} as const;

/** One metre beside the tree is 17.3 units, which puts gravity at 170 units/s². */
export const GRAVITY = 170;

/** The star on the tree top, which is also a light. */
export const STAR = {
  title: { landscape: { x: 126, y: 13 }, portrait: { x: 28.5, y: 41.5 } },
  tree: { landscape: { x: 72, y: 13 }, portrait: { x: 19.5, y: 20.6 } },
} as const;

/** Rows of the tree from the top: two and four blue chips, six alts, six memes. */
const ROWS: Record<Orientation, { cx: number; r: number; rows: [number, number[]][] }> = {
  landscape: {
    cx: 72,
    r: 3.1,
    rows: [
      [21, [-4.7, 4.7]],
      [34, [-14.2, -4.8, 4.8, 14.2]],
      [47.5, [-22.6, -13.5, -4.5, 4.5, 13.5, 22.6]],
      [61, [-25.6, -15.3, -5.1, 5.1, 15.3, 25.6]],
    ],
  },
  portrait: {
    cx: 19.5,
    r: 2.15,
    rows: [
      [28.2, [-3.7, 3.7]],
      [36.4, [-10.8, -3.6, 3.6, 10.8]],
      [44.8, [-15.6, -9.4, -3.1, 3.1, 9.4, 15.6]],
      [53.4, [-15.8, -9.5, -3.15, 3.15, 9.5, 15.8]],
    ],
  },
};

const hangersOf = ({ cx, r, rows }: (typeof ROWS)[Orientation]): Hanger[] =>
  rows.flatMap(([y, offsets]) => offsets.map((offset) => ({ x: cx + offset, y, r })));

/** One hanger per pack slot. */
export const HANGERS: Record<Orientation, readonly Hanger[]> = {
  landscape: hangersOf(ROWS.landscape),
  portrait: hangersOf(ROWS.portrait),
};

/**
 * The sled sprite is 660 x 440 px and stands on (330, 408). The open bag on it holds
 * three ornaments between two walls and a floor.
 */
export const SLED = {
  width: 660,
  height: 440,
  anchor: { x: 330, y: 408 },
  bag: { left: 91, right: 269, floor: 193, mouth: 118, ball: 43 },
  /** The part of the bag drawn over the ornaments. */
  front: { x: 50, y: 90, width: 270, height: 230 },
} as const;

/** Where the first, second and third ornament come to rest in a bag. */
export const RESTING: readonly [Point, Point, Point] = [
  { x: 135, y: 150 },
  { x: 225, y: 150 },
  { x: 180, y: 76.5 },
];

/** Stage units per sled sprite pixel beside the tree. */
export const sledScale = (orientation: Orientation) => (orientation === "portrait" ? 19 : 20) / 660;

export const SLED_SPACING = 23.6;

/** Where a seat's sled stands beside the tree. A phone has room for one sled only. */
export function sledPoint(seat: number, orientation: Orientation): Point {
  return orientation === "portrait"
    ? { x: 10.6, y: 82.6 }
    : { x: 13 + seat * SLED_SPACING, y: 84.4 };
}

/** The mouth of a seat's bag above the place its next ornament will rest. */
export function bagMouth(seat: number, index: number, orientation: Orientation): Point {
  const sled = sledPoint(seat, orientation);
  const scale = sledScale(orientation);
  return {
    x: sled.x + (RESTING[index]!.x - SLED.anchor.x) * scale,
    y: sled.y + (SLED.bag.mouth - SLED.anchor.y) * scale,
  };
}

/** On a phone rivals are rows of small slots beside the player's sled. */
export const RIVAL_ROWS = { x: 30.65, y: 72.9, slot: 2.6, row: 2.42 } as const;

export const rivalSlot = (row: number, index: number): Point => ({
  x: RIVAL_ROWS.x + index * RIVAL_ROWS.slot,
  y: RIVAL_ROWS.y + row * RIVAL_ROWS.row,
});

/** The three gift boxes of the captain screen. */
export const GIFTS = {
  landscape: { xs: [42, 72, 102], base: 74, top: 35, scale: 0.05, ball: 4.6 },
  portrait: { xs: [7, 19.5, 32], base: 63, top: 37, scale: 0.0255, ball: 2.35 },
} as const;

/** The gift box sprite: 460 x 560 px, standing on (230, 480); a captain rests at y = 346. */
export const GIFT_SPRITE = {
  width: 460,
  height: 560,
  base: { x: 230, y: 480 },
  rest: 346,
} as const;

/**
 * Where the winner's sled stands on the result screen, its scale, and how high above its
 * bag the winner throws an ornament.
 */
export const PODIUM = {
  landscape: { x: 36, y: 80, scale: 54 / 660, reach: 38 },
  portrait: { x: 19.5, y: 44.5, scale: 33 / 660, reach: 17 },
} as const;
