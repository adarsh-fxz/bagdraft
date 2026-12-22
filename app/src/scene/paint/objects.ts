import { SLED } from "../layout";
import type { Frame } from "../view";

import { lit, shadow } from "./light";

const SHEET_COLUMNS = 6;
const SHEET_ROWS = 6;
/** An ornament cell is 2.6 radii wide; the ball's centre sits below the cell's middle. */
const CELL_WIDTH = 2.6;
const BALL_CENTRE = 168 / 310;

interface OrnamentOptions {
  angle?: number;
  /** Distance from the ball's centre up to the hook it swings on; 0 spins it in place. */
  hook?: number;
  /** Extra scale of the current transform, so the cached copy has the right resolution. */
  zoom?: number;
  /** Draw from the sheet: for ornaments whose size changes every frame. */
  resizing?: boolean;
}

/** Draws a token's glass ornament centred on (x, y). */
export function paintOrnament(
  { ctx, view, sprites }: Frame,
  token: number,
  x: number,
  y: number,
  r: number,
  { angle = 0, hook = 0, zoom = 1, resizing = false }: OrnamentOptions = {},
): void {
  const sheet = sprites.get("ornaments");
  if (!sheet || r <= 0) return;
  const cell = {
    width: sheet.naturalWidth / SHEET_COLUMNS,
    height: sheet.naturalHeight / SHEET_ROWS,
  };
  const region = {
    ...cell,
    x: (token % SHEET_COLUMNS) * cell.width,
    y: Math.floor(token / SHEET_COLUMNS) * cell.height,
  };
  const width = r * CELL_WIDTH;
  const height = (width * cell.height) / cell.width;
  const top = -height * BALL_CENTRE;

  ctx.save();
  ctx.translate(x, y - hook);
  ctx.rotate(angle);
  ctx.translate(0, hook);
  const copy = resizing
    ? null
    : sprites.scaledTo("ornaments", region, width * zoom * view.unit * view.density);
  if (copy) {
    ctx.drawImage(copy, -width / 2, top, width, height);
  } else {
    ctx.drawImage(
      sheet,
      region.x,
      region.y,
      region.width,
      region.height,
      -width / 2,
      top,
      width,
      height,
    );
  }
  ctx.restore();
}

export function paintSledShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
) {
  shadow(ctx, x + 10 * scale, y - 11 * scale, 310 * scale, 35 * scale, 0.5);
}

/** An ornament in or above a sled's bag, in sled sprite pixels. */
interface Carried {
  slot: number;
  x: number;
  y: number;
  angle: number;
}

interface SledOptions {
  pitch?: number;
  lamplight?: number;
  /** Ornaments thrown out of the bag: they rise from behind its front. */
  aloft?: readonly Carried[];
}

const SLED_SHEET = { columns: 2, rows: 3 };

/** Draws a seat's sled with everything in its bag, standing on (x, y). */
export function paintSled(
  frame: Frame,
  seat: number,
  x: number,
  y: number,
  scale: number,
  { pitch = 0, lamplight = 0, aloft = [] }: SledOptions = {},
): void {
  const { ctx, view, sprites, world, model } = frame;
  const sheet = sprites.get("sleds");
  if (!sheet) return;
  const pixels = scale * view.unit * view.density;
  const cell = {
    width: sheet.naturalWidth / SLED_SHEET.columns,
    height: sheet.naturalHeight / SLED_SHEET.rows,
  };
  const sled = sprites.scaledTo(
    "sleds",
    {
      ...cell,
      x: (seat % SLED_SHEET.columns) * cell.width,
      y: Math.floor(seat / SLED_SHEET.columns) * cell.height,
    },
    SLED.width * pixels,
  );
  if (!sled) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pitch);
  ctx.scale(scale, scale);
  ctx.translate(-SLED.anchor.x, -SLED.anchor.y);
  ctx.drawImage(sled, 0, 0, SLED.width, SLED.height);
  for (const ball of [...world.bags[seat]!, ...aloft]) {
    const token = ball && model.pack?.[ball.slot];
    if (token == null) continue;
    paintOrnament(frame, token, ball!.x, ball!.y, SLED.bag.ball, {
      angle: ball!.angle,
      zoom: scale,
    });
  }

  const frontSheet = sprites.get("sledFront");
  if (frontSheet) {
    const { x: fx, y: fy, width, height } = SLED.front;
    const ratio = frontSheet.naturalWidth / SLED.width;
    const region = { x: fx * ratio, y: fy * ratio, width: width * ratio, height: height * ratio };
    const front = sprites.scaledTo("sledFront", region, width * pixels);
    if (front) ctx.drawImage(front, fx, fy, width, height);
  }
  if (lamplight > 0.03) {
    lit(ctx, () => {
      ctx.globalAlpha = Math.min(0.42, lamplight);
      ctx.drawImage(sled, 0, 0, SLED.width, SLED.height);
    });
  }
  ctx.restore();
}
