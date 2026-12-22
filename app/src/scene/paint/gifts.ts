import { GIFTS, GIFT_SPRITE, STAGE } from "../layout";
import { picksOf } from "../model";
import { gust } from "../physics/ornament";
import type { Frame } from "../view";

import { lightPool, lit, paintSnowfall, shadow } from "./light";
import { paintOrnament } from "./objects";

const { width: WIDTH, height: HEIGHT, base: BASE, rest: REST } = GIFT_SPRITE;
const HOOK = 1.39;

/** The front rim of the box in sprite pixels: ornaments show only above it. */
const RIM = [
  [0, 213],
  [75, 213],
  [170, 272],
  [385, 246],
  [WIDTH, 246],
] as const;

/** The viewer's three tokens over three open boxes; the chosen captain drops into its own. */
export function paintGifts(frame: Frame): void {
  const { ctx, view, world, model, sprites } = frame;
  const { xs, base, top, scale, ball } = GIFTS[view.orientation];
  const { portrait } = view;
  const centre = STAGE[view.orientation].width / 2;

  // Dim the tree behind, then light the snow the boxes stand on.
  ctx.fillStyle = "rgb(6 17 36 / 0.8)";
  ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
  lit(ctx, () => lightPool(ctx, centre, base, portrait ? 30 : 70, portrait ? 7 : 11, 0.62));

  const box = sprites.get("giftBox");
  if (!box || model.me === null) return;
  const sheetScale = box.naturalWidth / WIDTH;
  const mine = picksOf(model, model.me);
  const sway = gust(world.time, 0) * 0.02;

  for (const x of xs) {
    shadow(ctx, x + 10 * scale, base - 14 * scale, 260 * scale, 48 * scale, 0.75);
  }
  lit(ctx, () => {
    for (const x of xs) {
      lightPool(ctx, x, base - 120 * scale, portrait ? 11 : 24, portrait ? 13 : 28, 0.7);
    }
  });

  xs.forEach((x, index) => {
    const gift = world.gifts[index]!;
    const left = x - BASE.x * scale;
    const boxTop = base - BASE.y * scale;
    const sprite = [0, 0, WIDTH * sheetScale, HEIGHT * sheetScale] as const;
    const target = [WIDTH * scale, HEIGHT * scale] as const;
    ctx.drawImage(box, ...sprite, left, boxTop, ...target);

    const slot = mine[index];
    const token = slot === undefined ? undefined : model.pack?.[slot];
    if (token === undefined) return;
    const y = top + (boxTop + REST * scale - top) * gift.drop;
    const hanging = !gift.chosen;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left - 9, boxTop + RIM[0][1] * scale);
    for (const [rimX, rimY] of RIM) ctx.lineTo(left + rimX * scale, boxTop + rimY * scale);
    ctx.lineTo(left + WIDTH * scale + 9, boxTop + RIM.at(-1)![1] * scale);
    ctx.lineTo(left + WIDTH * scale + 9, view.top);
    ctx.lineTo(left - 9, view.top);
    ctx.clip();
    if (hanging && gift.drop < 0.02) {
      const from = top - (portrait ? 14 : 18);
      const thread = ctx.createLinearGradient(0, from, 0, top - HOOK * ball);
      thread.addColorStop(0, "rgb(255 226 176 / 0)");
      thread.addColorStop(1, "rgb(255 226 176 / 0.9)");
      ctx.strokeStyle = thread;
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.moveTo(x, from);
      ctx.lineTo(x + Math.sin(sway), y - HOOK * ball);
      ctx.stroke();
    }
    paintOrnament(frame, token, x, y, ball, {
      angle: hanging ? sway : 0,
      hook: hanging ? HOOK * ball : 0,
    });
    ctx.restore();

    const lid = sprites.get("giftLid");
    if (gift.lid === null || !lid) return;
    ctx.globalAlpha = Math.min(1, (1 - gift.lid) * 5 + 0.05);
    ctx.drawImage(lid, ...sprite, left, boxTop - gift.lid * 16, ...target);
    ctx.globalAlpha = 1;
  });
  paintSnowfall(frame, 0.8);
}
