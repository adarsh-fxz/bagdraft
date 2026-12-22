import { GRAVITY, type Point } from "../layout";

/** A piece of foil confetti: so light that the air decides how it falls. */
export interface Paper extends Point {
  vx: number;
  vy: number;
  /** The falling speed at which drag carries its weight. */
  terminal: number;
  width: number;
  height: number;
  /** Its direction on screen. */
  angle: number;
  spin: number;
  /** How far it has turned over: at 0 it faces the viewer, a quarter turn on it is edge-on. */
  turn: number;
  tumble: number;
  /** Which colour of the palette it has. */
  color: number;
  /** The height at which it lies down on the snow. */
  ground: number;
  resting: boolean;
}

/** How much of its falling speed a tilted sheet turns into sliding sideways. */
const GLIDE = 0.6;

/** Moves a sheet through air: gravity, drag, and the sideways slide of a tumbling sheet. */
export function stepPaper(paper: Paper, wind: number, dt: number): void {
  if (paper.resting) return;
  paper.angle += paper.spin * dt;
  paper.turn += paper.tumble * dt;

  // With drag in proportion to speed, velocity approaches this one exponentially.
  const driftX = wind + GLIDE * paper.terminal * Math.sin(2 * paper.turn);
  const driftY = paper.terminal * (0.8 + 0.4 * Math.sin(paper.turn) ** 2);
  const kept = Math.exp((-GRAVITY / paper.terminal) * dt);
  paper.vx = driftX + (paper.vx - driftX) * kept;
  paper.vy = driftY + (paper.vy - driftY) * kept;
  paper.x += paper.vx * dt;
  paper.y += paper.vy * dt;

  if (paper.vy > 0 && paper.y >= paper.ground) {
    paper.y = paper.ground;
    paper.turn = Math.cos(paper.turn) >= 0 ? 0 : Math.PI;
    paper.resting = true;
  }
}
