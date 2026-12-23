import { BERRY, type Foil, GOLD, HATS } from "../foil";
import { PODIUM, SLED } from "../layout";
import type { Paper } from "../physics/paper";
import type { Frame } from "../view";

import { paintPuffs, paintSnowfall } from "./light";
import { paintSled, paintSledShadow } from "./objects";

/** Seen at this angle, paper that lies on the snow is this much flatter. */
const LYING = 0.42;
const THINNEST = 0.1;

const foilOf = (share: number, seat: number): Foil =>
  share < 0.5 ? HATS[seat]! : share < 0.82 ? GOLD : BERRY;

function paintPapers({ ctx, world }: Frame, seat: number, shown: (paper: Paper) => boolean): void {
  for (const paper of world.papers) {
    if (!shown(paper)) continue;
    const facing = Math.cos(paper.turn);
    const foil = foilOf(paper.color, seat);
    const height = paper.height * Math.max(THINNEST, Math.abs(facing));
    ctx.save();
    ctx.translate(paper.x, paper.y);
    if (paper.resting) ctx.scale(1, LYING);
    ctx.rotate(paper.angle);
    ctx.fillStyle = facing >= 0 ? foil.face : foil.back;
    ctx.fillRect(-paper.width / 2, -height / 2, paper.width, height);
    ctx.restore();
  }
}

/** The winner's sled at sunrise, with whatever it throws into the air. */
export function paintPodium(frame: Frame): void {
  const { ctx, view, world, model } = frame;
  const { winner } = model;
  const { celebration } = world;
  if (winner !== null && !celebration?.waiting) {
    const stand = PODIUM[view.orientation];
    const { scale } = stand;
    const x = stand.x - (celebration?.distance ?? 0);
    const y = stand.y - (celebration?.hop ?? 0);
    const aloft = world.flying.map((flight) => ({
      slot: flight.slot,
      x: (flight.x - x) / scale + SLED.anchor.x,
      y: (flight.y - y) / scale + SLED.anchor.y,
      angle: flight.angle,
    }));
    // Confetti that comes down further away passes behind the sled.
    paintPapers(frame, winner, (paper) => paper.ground < stand.y);
    paintSledShadow(ctx, x, stand.y, scale);
    paintSled(frame, winner, x, y, scale, { pitch: celebration?.pitch, aloft });
    paintPuffs(frame, winner);
    paintPapers(frame, winner, (paper) => paper.ground >= stand.y);
  }
  paintSnowfall(frame, 0.9);
}
