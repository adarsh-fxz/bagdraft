import type { Frame } from "../view";

type Stop = readonly [offset: number, color: string];

/** A soft round gradient drawn once and reused as a stamp, which is far cheaper per frame. */
function stamp(size: number, stops: readonly Stop[], innerRadius = 0): () => HTMLCanvasElement {
  let canvas: HTMLCanvasElement | null = null;
  return () => {
    if (canvas) return canvas;
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    const middle = size / 2;
    const gradient = context.createRadialGradient(
      middle,
      middle,
      innerRadius,
      middle,
      middle,
      middle,
    );
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    return canvas;
  };
}

const snowStamp = stamp(48, [
  [0, "rgb(255 255 255 / 1)"],
  [0.35, "rgb(255 255 255 / 0.75)"],
  [1, "rgb(255 255 255 / 0)"],
]);

/** A bulb: a small bright core with a warm falloff. */
const bulbStamp = stamp(96, [
  [0, "rgb(255 226 176 / 1)"],
  [0.07, "rgb(255 206 138 / 0.72)"],
  [0.2, "rgb(255 176 92 / 0.3)"],
  [0.45, "rgb(255 150 66 / 0.09)"],
  [1, "rgb(255 140 60 / 0)"],
]);

/** Light falling on a surface: wide, warm and without a core. */
const poolStamp = stamp(96, [
  [0, "rgb(255 190 112 / 0.62)"],
  [0.25, "rgb(255 178 98 / 0.4)"],
  [0.55, "rgb(255 164 82 / 0.14)"],
  [1, "rgb(255 150 70 / 0)"],
]);

const shadowStamp = stamp(
  64,
  [
    [0, "rgb(2 8 14 / 0.8)"],
    [1, "rgb(2 8 14 / 0)"],
  ],
  8,
);

type Context = CanvasRenderingContext2D;

const INVISIBLE = 0.01;

function put(
  ctx: Context,
  image: HTMLCanvasElement,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number,
) {
  if (alpha < INVISIBLE) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(image, x - rx, y - ry, 2 * rx, 2 * ry);
}

/** Runs `paint` with additive blending: light adds to what it falls on. */
export function lit(ctx: Context, paint: () => void): void {
  ctx.globalCompositeOperation = "lighter";
  paint();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

/** Call inside `lit`. */
export const bulb = (ctx: Context, x: number, y: number, r: number, alpha: number) =>
  put(ctx, bulbStamp(), x, y, r, r, alpha);

/** Call inside `lit`. */
export const lightPool = (
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number,
) => put(ctx, poolStamp(), x, y, rx, ry, alpha);

export function shadow(
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number,
): void {
  put(ctx, shadowStamp(), x, y, rx, ry, alpha);
  ctx.globalAlpha = 1;
}

export const powder = (ctx: Context, x: number, y: number, r: number, alpha: number) =>
  put(ctx, snowStamp(), x, y, r, r, alpha);

/** The snow that one seat's sled has thrown up. */
export function paintPuffs({ ctx, world }: Frame, seat: number): void {
  for (const puff of world.puffs) {
    if (puff.seat !== seat) continue;
    const age = puff.elapsed / puff.duration;
    powder(ctx, puff.x, puff.y, puff.radius * (1 + age * 1.3), 0.8 * (1 - age) ** 1.4);
  }
  ctx.globalAlpha = 1;
}

const PORTRAIT_FLAKES = 40;

export function paintSnowfall({ ctx, view, world }: Frame, strength: number): void {
  const width = view.right - view.left;
  const height = view.bottom - view.top;
  const count = view.portrait ? PORTRAIT_FLAKES : world.snow.length;
  for (let index = 0; index < count; index++) {
    const flake = world.snow[index]!;
    const radius = 0.16 * flake.z * (view.portrait ? 0.8 : 1);
    // The nearest flakes are out of focus, so they are fainter.
    const blur = flake.z > 1.8 ? 0.6 : 1;
    const alpha = strength * Math.min(0.85, 0.3 + 0.28 * flake.z) * blur;
    powder(ctx, view.left + flake.x * width, view.top + flake.y * height, radius, alpha);
  }
  ctx.globalAlpha = 1;
}
