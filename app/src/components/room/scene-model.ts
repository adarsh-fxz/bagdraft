import type { Game } from "@/lib/game";
import type { SceneModel, ScenePhase } from "@/scene/model";
import { EMPTY_SCENE } from "@/scene/model";

/** What the interface adds to the room itself. */
export interface SceneView {
  focus: number | null;
  /** The viewer's captain as a pack slot, once wrapped. */
  captain: number | null;
  /** The last ornament has landed, so the gift boxes may come out. */
  wrapping: boolean;
  /** Bag returns in ppm. */
  totals: readonly number[];
  /** The race is over and `totals` are the final ones. */
  over: boolean;
  winner: number | null;
}

const PPM_PER_PERCENT = 10_000;

function phaseOf(game: Game, wrapping: boolean): ScenePhase {
  switch (game.state) {
    case "live":
      return "race";
    case "ended":
    case "settled":
      return "podium";
    default:
      return wrapping && game.me !== null ? "gifts" : "tree";
  }
}

/** Describes a room to the canvas. Without a room it shows the tree while one loads. */
export function sceneModel(game: Game | null, view: SceneView): SceneModel {
  if (!game) return { ...EMPTY_SCENE, phase: "tree" };
  return {
    phase: phaseOf(game, view.wrapping),
    names: game.seats.map((seat) => seat.name),
    bots: game.seats.filter((seat) => seat.bot).map((seat) => seat.index),
    me: game.me,
    pack: game.pack,
    picks: game.picks,
    onClock: game.onClock,
    focus: view.focus,
    captain: view.captain,
    totals: view.totals.map((total) => total / PPM_PER_PERCENT),
    endsAt: game.state === "live" ? game.endsAt : null,
    over: view.over,
    winner: view.winner,
  };
}
