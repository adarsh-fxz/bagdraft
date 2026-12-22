import { chainNow } from "@/lib/clock";

import {
  LANES,
  RACE_SLED_SCALE,
  START,
  TRACK_VIEW,
  depthScale,
  finishDistance,
  laneAt,
  laneOf,
  seatLane,
  tickLabel,
  tickStep,
  trackY,
} from "../track";
import type { Frame } from "../view";

import { bulb, lightPool, lit, paintSnowfall, powder } from "./light";
import { paintSled, paintSledShadow } from "./objects";

/** The track image: one tile is this wide in track units and 90 units tall. */
const TILE = { width: 139.2, height: 90 };
/** Above this height the image is distant scenery, which moves as one piece. */
const HORIZON = 25.8;
const STRIP = 1.07;
/** Street lamps on the tile, in track units, and how high their heads hang. */
const LAMPS = [37.6, 107.2];
const LAMP_HEAD = 12.4;
const LAMP_POOL = 23.5;
const DAWN_SECONDS = 40;
const SKY = "#08162e";

/** The lamps stand behind the track, so the far lanes catch most of their light. */
const LAMPLIGHT_BY_LANE = [0, 0.04, 0.1, 0.18, 0.3, 0.42];
const LANTERN = { x: 7.35, y: 3.1 };

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** Draws the track in thin strips, each scrolling at the speed of its own depth. */
function paintGround({ ctx, view, world, sprites }: Frame): void {
  const { cx, zoom, stretch } = TRACK_VIEW[view.orientation];
  ctx.fillStyle = SKY;
  ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
  const image = sprites.get("track");
  if (!image) return;
  const copy = sprites.scaledTo(
    "track",
    { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight },
    TILE.width * 0.95 * zoom * view.unit * view.density,
  );
  if (!copy) return;
  const rows = copy.height / TILE.height;

  const strip = (from: number, to: number) => {
    const scale = depthScale((from + to) / 2) * zoom;
    const tile = TILE.width * scale;
    let x = cx - wrap(world.camera, TILE.width) * scale;
    while (x > view.left) x -= tile;
    for (; x < view.right; x += tile) {
      if (x + tile <= view.left) continue;
      ctx.drawImage(
        copy,
        0,
        from * rows,
        copy.width,
        (to - from) * rows,
        x,
        trackY(from, view.orientation),
        tile + 0.02,
        (to - from) * stretch + 0.03,
      );
    }
  };
  strip(0, HORIZON);
  for (let y = HORIZON; y < TILE.height; y += STRIP) strip(y, Math.min(TILE.height, y + STRIP));
}

/** The last seconds warm towards sunrise. */
function paintDawn({ ctx, view }: Frame, secondsLeft: number): void {
  const day = Math.max(0, 1 - secondsLeft / DAWN_SECONDS);
  if (day === 0) return;
  const top = trackY(0, view.orientation);
  const height = 60 * TRACK_VIEW[view.orientation].stretch;
  lit(ctx, () => {
    const glow = ctx.createLinearGradient(0, top, 0, top + height);
    glow.addColorStop(0, `rgb(255 150 80 / ${0.26 * day})`);
    glow.addColorStop(1, `rgb(120 90 70 / ${0.16 * day})`);
    ctx.fillStyle = glow;
    ctx.fillRect(view.left, top, view.right - view.left, height);
  });
}

/** Lights the street lamps and returns where they stand. */
function paintLamps({ ctx, view, world }: Frame): number[] {
  const { cx, zoom } = TRACK_VIEW[view.orientation];
  const scale = depthScale(12) * zoom;
  const tile = TILE.width * scale;
  const lamps: number[] = [];
  let x = cx - wrap(world.camera, TILE.width) * scale;
  while (x > view.left - 12) x -= tile;
  lit(ctx, () => {
    for (; x < view.right + 12; x += tile) {
      for (const offset of LAMPS) {
        const lamp = x + offset * scale;
        if (lamp < view.left - 14 || lamp > view.right + 14) continue;
        lamps.push(lamp);
        bulb(ctx, lamp, trackY(LAMP_HEAD, view.orientation), 8 * zoom, 0.85);
        const pool = trackY(LAMP_POOL, view.orientation);
        lightPool(ctx, lamp, pool, 27 * zoom, 11 * zoom, 0.78);
      }
    }
  });
  return lamps;
}

interface Mark {
  x: number;
  label: string;
  start: boolean;
}

/** The start line and a % mark at every round step, drawn on the snow. */
function paintMarks({ ctx, view, world, model }: Frame): { y: number; marks: Mark[] } {
  const { portrait, orientation } = view;
  const { cx, zoom } = TRACK_VIEW[orientation];
  const far = laneAt(LANES - 1, orientation);
  const near = laneAt(0, orientation);
  const top = far.y - (portrait ? 4.7 : 8.6);
  const bottom = near.y + (portrait ? 1.4 : 2.6);
  const topScale = depthScale(24) * zoom;
  const bottomScale = depthScale(83) * zoom;
  const perPercent = world.raceScale ?? 1;
  const step = tickStep(perPercent * zoom, portrait ? 7 : 11);

  const marks: Mark[] = [];
  for (let index = -10; index <= 30; index++) {
    const position = START[orientation] + index * step * perPercent;
    const x = cx + position * topScale;
    if (x < view.left + 1 || x > (portrait ? 38 : 104)) continue;
    const start = index === 0;
    ctx.strokeStyle = start ? "rgb(178 28 40 / 0.95)" : "rgb(24 48 80 / 0.2)";
    ctx.lineWidth = start ? (portrait ? 0.28 : 0.42) : 0.12;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(cx + position * bottomScale, bottom);
    ctx.stroke();
    marks.push({ x, label: start ? "Start" : tickLabel(index * step, step), start });
  }
  paintFinish(ctx, { cx, top, bottom, topScale, bottomScale }, finishX(world, model.endsAt));
  return { y: top, marks };
}

const secondsLeft = (endsAt: number | null) =>
  endsAt === null ? Infinity : Math.max(0, endsAt - chainNow());

function finishX(world: Frame["world"], endsAt: number | null): number {
  const leader = Math.max(...world.sleds.map((sled) => sled.x ?? -Infinity));
  return leader + finishDistance(secondsLeft(endsAt));
}

interface Band {
  cx: number;
  top: number;
  bottom: number;
  topScale: number;
  bottomScale: number;
}

const CHECKER = { rows: 26, columns: 2, width: 2.2 };

/** A chequered band across all lanes, sliding in for the last second or so. */
function paintFinish(ctx: CanvasRenderingContext2D, band: Band, position: number): void {
  if (position > 80) return;
  const at = (x: number, t: number) =>
    [
      band.cx + x * (band.topScale + (band.bottomScale - band.topScale) * t),
      band.top + (band.bottom - band.top) * t,
    ] as const;
  for (let row = 0; row < CHECKER.rows; row++) {
    const from = row / CHECKER.rows;
    const to = (row + 1) / CHECKER.rows;
    for (let column = 0; column < CHECKER.columns; column++) {
      const left = position + column * CHECKER.width;
      const right = left + CHECKER.width;
      ctx.fillStyle = (row + column) % 2 ? "rgb(20 28 40 / 0.92)" : "rgb(250 250 250 / 0.95)";
      ctx.beginPath();
      ctx.moveTo(...at(left, from));
      ctx.lineTo(...at(right, from));
      ctx.lineTo(...at(right, to));
      ctx.lineTo(...at(left, to));
      ctx.fill();
    }
  }
}

function paintPuffs({ ctx, world }: Frame, seat: number): void {
  for (const puff of world.puffs) {
    if (puff.seat !== seat) continue;
    const age = puff.elapsed / puff.duration;
    powder(ctx, puff.x, puff.y, puff.radius * (1 + age * 1.3), 0.8 * (1 - age) ** 1.4);
  }
  ctx.globalAlpha = 1;
}

/** One lane: runner tracks, the sled with its lantern, and the snow it throws up. */
function paintRacer(frame: Frame, seat: number, lamps: readonly number[]): void {
  const { ctx, view, world, model } = frame;
  const sled = world.sleds[seat]!;
  if (sled.x === null) return;
  const laneIndex = laneOf(seat, model.me);
  const lane = laneAt(laneIndex, view.orientation);
  const { size } = lane;
  const x = lane.cx + sled.x * lane.scale;
  const mine = seat === model.me;

  ctx.strokeStyle = "rgb(22 44 80 / 0.3)";
  ctx.lineWidth = 0.3 * size;
  for (const runner of [-0.12, -1.55]) {
    ctx.beginPath();
    ctx.moveTo(view.left, lane.y + runner * size);
    ctx.lineTo(x - 7.2 * size, lane.y + (runner - sled.heave * 0.6) * size);
    ctx.stroke();
  }

  const reach = 15 * TRACK_VIEW[view.orientation].zoom;
  const nearLamp = lamps.reduce(
    (most, lamp) => Math.max(most, Math.exp(-(((x - lamp) / reach) ** 2))),
    0,
  );
  const lanternX = x + LANTERN.x * size;
  const lanternY = lane.y - (LANTERN.y + sled.heave) * size;

  const scale = RACE_SLED_SCALE * size;
  paintSledShadow(ctx, x, lane.y - 0.1 * size, scale);
  lit(ctx, () =>
    lightPool(
      ctx,
      lanternX + 5.5 * size,
      lane.y - 0.3 * size,
      10 * size,
      2.4 * size,
      mine ? 1 : 0.6,
    ),
  );
  paintPuffs(frame, seat);
  paintSled(frame, seat, x, lane.y - sled.heave * size + 0.1, scale, {
    pitch: sled.pitch,
    lamplight: nearLamp * LAMPLIGHT_BY_LANE[laneIndex]!,
  });

  ctx.fillStyle = "#1c222b";
  ctx.fillRect(lanternX - 0.34 * size, lanternY - 0.62 * size, 0.68 * size, 0.24 * size);
  ctx.fillRect(lanternX - 0.34 * size, lanternY + 0.42 * size, 0.68 * size, 0.18 * size);
  ctx.fillStyle = "#ffe3ae";
  ctx.fillRect(lanternX - 0.26 * size, lanternY - 0.38 * size, 0.52 * size, 0.8 * size);
  lit(ctx, () => bulb(ctx, lanternX, lanternY, 2.7 * size, mine ? 0.95 : 0.7));
}

/** Text is drawn in CSS pixels so that its hinting matches the interface. */
function paintLabels(frame: Frame, y: number, marks: readonly Mark[]): void {
  const { ctx, view, world, model, font } = frame;
  const { unit, density, portrait, orientation } = view;
  ctx.setTransform(density, 0, 0, density, density * view.originX, density * view.originY);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  const pill = (x: number, top: number, width: number, height: number) => {
    ctx.beginPath();
    ctx.roundRect(x, top, width, height, height / 2);
    ctx.fill();
  };

  const markHeight = Math.max(15, (portrait ? 1.7 : 2.2) * unit);
  ctx.font = `700 ${Math.max(10, (portrait ? 1.05 : 1.3) * unit)}px ${font}`;
  for (const { x, label, start } of marks) {
    const width = ctx.measureText(label).width + 1.2 * unit;
    const top = (y - 0.4) * unit - markHeight;
    ctx.fillStyle = start ? "#b21c28" : "rgb(12 24 42 / 0.72)";
    pill(x * unit - width / 2, top, width, markHeight);
    ctx.fillStyle = "#fff";
    ctx.fillText(label, x * unit, top + markHeight / 2 + 0.5);
  }

  const nameHeight = Math.max(16, (portrait ? 1.9 : 2.5) * unit);
  ctx.font = `700 ${Math.max(10.5, (portrait ? 1.1 : 1.4) * unit)}px ${font}`;
  model.names.forEach((name, seat) => {
    const sled = world.sleds[seat]!;
    if (sled.x === null) return;
    const lane = seatLane(seat, model.me, orientation);
    const right = (lane.cx + sled.x * lane.scale - 9.2 * lane.size) * unit;
    const middle = (lane.y - 4.2 * lane.size) * unit;
    const width = ctx.measureText(name).width + 1.4 * unit;
    if (right - width < view.left * unit + 4) return;
    const mine = seat === model.me;
    ctx.fillStyle = mine ? "#ffc46b" : "rgb(9 20 36 / 0.8)";
    pill(right - width, middle - nameHeight / 2, width, nameHeight);
    ctx.fillStyle = mine ? "#0b1622" : "#fff";
    ctx.fillText(name, right - width / 2, middle + 0.5);
  });
}

export function paintRace(frame: Frame): void {
  const { ctx, view, world, model } = frame;
  paintGround(frame);
  paintDawn(frame, secondsLeft(model.endsAt));
  const lamps = paintLamps(frame);
  if (view.portrait) {
    // Fade the snow into the panel below the track.
    const end = trackY(TILE.height, view.orientation);
    const top = end - 9;
    const fade = ctx.createLinearGradient(0, top, 0, end - 0.3);
    fade.addColorStop(0, "rgb(10 24 46 / 0)");
    fade.addColorStop(1, "rgb(10 24 46 / 1)");
    ctx.fillStyle = fade;
    ctx.fillRect(view.left, top, view.right - view.left, view.bottom - top);
  }
  const { y, marks } = paintMarks(frame);

  // Far lanes first, so near sleds pass in front.
  const seats = model.names
    .map((_, seat) => ({ seat, y: seatLane(seat, model.me, view.orientation).y }))
    .sort((a, b) => a.y - b.y);
  for (const { seat } of seats) paintRacer(frame, seat, lamps);

  ctx.fillStyle = "#fff";
  for (const ball of world.snowballs) {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  paintSnowfall(frame, 0.8);
  paintLabels(frame, y, marks);
}
