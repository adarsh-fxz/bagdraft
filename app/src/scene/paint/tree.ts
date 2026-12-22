import { HANGERS, PODIUM, STAR, sledPoint, sledScale } from "../layout";
import lights from "../tree-lights.json";
import type { Frame } from "../view";

import { bulb, lightPool, lit, paintSnowfall, shadow } from "./light";
import { paintOrnament, paintSled, paintSledShadow } from "./objects";

/** Distance from an ornament's centre to its hook, in radii. */
const HOOK = 1.39;

/** Ornaments appear one after another once the pack is dealt. */
const APPEAR_EVERY = 0.07;
const APPEAR_SECONDS = 0.45;

/** Bulbs shimmer out of step with each other, and flare around a picked ornament. */
function paintBulbs({ ctx, view, world }: Frame, scene: "title" | "tree", brightness: number) {
  const { time, flare } = world;
  lit(ctx, () => {
    lights[scene][view.orientation].forEach(([x, y, size], index) => {
      const shimmer = Math.sin(time * (0.8 + (index % 5) * 0.13) + index * 2.4);
      let alpha = brightness * (0.4 + 0.16 * shimmer);
      if (flare) {
        const distance = Math.hypot(x! - flare.x, y! - flare.y);
        alpha += 0.9 * Math.exp(-distance / 9) * Math.exp(-flare.elapsed * 2.6);
      }
      bulb(ctx, x!, y!, 0.55 + 0.26 * size!, alpha);
    });
  });
}

function paintStar({ ctx, view, world }: Frame, scene: "title" | "tree", brightness: number) {
  const { x, y } = STAR[scene][view.orientation];
  const radius = view.portrait ? 6 : scene === "title" ? 11 : 10;
  const breath = 0.85 + 0.12 * Math.sin(world.time * 0.9);
  lit(ctx, () => lightPool(ctx, x, y, radius, radius, brightness * breath));
}

export function paintTitle(frame: Frame): void {
  paintBulbs(frame, "title", 1);
  paintStar(frame, "title", 0.8);
  paintSnowfall(frame, 0.95);
}

/** Back-out easing: an ornament grows slightly past its size, then settles. */
const pop = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

function paintOrnaments(frame: Frame, myTurn: boolean): void {
  const { ctx, view, world, model } = frame;
  const { pack } = model;
  if (!pack) return;
  const taken = new Set(model.picks.map((pick) => pick.slot));
  HANGERS[view.orientation].forEach(({ x, y, r }, slot) => {
    if (taken.has(slot)) return;
    const age = (world.dealtFor - slot * APPEAR_EVERY) / APPEAR_SECONDS;
    if (age <= 0) return;
    const appearing = age < 1;
    const size = r * (appearing ? pop(age) : 1);
    const focused = slot === model.focus;
    if (focused) lit(ctx, () => bulb(ctx, x, y, r * 3.6, myTurn ? 0.95 : 0.5));
    shadow(ctx, x + 0.5, y + r * 0.05 + 1.1, size * 1.35, size * 1.35, 1);
    paintOrnament(frame, pack[slot]!, x, y, focused ? size * 1.13 : size, {
      angle: world.hung[slot]!.angle,
      hook: HOOK * r,
      resizing: appearing,
    });
  });
}

/** The seats whose sleds fit on screen: all of them, or only the viewer's on a phone. */
function visibleSeats({ view, model }: Frame): number[] {
  if (view.portrait) return model.names.length > 0 ? [model.me ?? 0] : [];
  return model.names.map((_, seat) => seat);
}

export function paintTree(frame: Frame): void {
  const { ctx, view, world, model } = frame;
  const myTurn = model.me !== null && model.onClock === model.me;
  paintBulbs(frame, "tree", myTurn ? 1 : 0.62);
  paintStar(frame, "tree", myTurn ? 0.8 : 0.5);
  paintOrnaments(frame, myTurn);

  const scale = sledScale(view.orientation);
  for (const seat of visibleSeats(frame)) {
    const point = sledPoint(seat, view.orientation);
    const x = point.x + world.arrivals[seat]!.offset;
    paintSledShadow(ctx, x, point.y, scale);
    if (seat === model.onClock) {
      lit(ctx, () => lightPool(ctx, x, point.y - 1.2, 495 * scale, 165 * scale, 1));
    }
    paintSled(frame, seat, x, point.y, scale);
  }

  for (const flight of world.flying) {
    const token = model.pack?.[flight.slot];
    if (token === undefined) continue;
    const progress = Math.min(1, flight.elapsed / flight.duration);
    const r = flight.fromRadius + (flight.toRadius - flight.fromRadius) * progress;
    paintOrnament(frame, token, flight.x, flight.y, r, { angle: flight.angle, resizing: true });
  }
  paintSnowfall(frame, 0.9);
}

export function paintPodium(frame: Frame): void {
  const { ctx, view, model } = frame;
  if (model.winner === null) return;
  const { x, y, scale } = PODIUM[view.orientation];
  paintSledShadow(ctx, x, y, scale);
  paintSled(frame, model.winner, x, y, scale);
  paintSnowfall(frame, 0.9);
}
