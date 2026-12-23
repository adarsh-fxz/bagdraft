/**
 * What the canvas needs to know about a room. React derives it from chain state; the
 * stage turns each change into motion.
 */
export type ScenePhase = "title" | "tree" | "gifts" | "race" | "podium";

export interface ScenePick {
  /** Pack slot, 0 to 17. */
  slot: number;
  seat: number;
}

export interface SceneModel {
  phase: ScenePhase;
  /** Display names of the seats taken so far. */
  names: readonly string[];
  /** Seats played by the house. */
  bots: readonly number[];
  /** The viewer's seat, or null when watching. */
  me: number | null;
  /** Catalog index per pack slot; null until the pack is dealt. */
  pack: readonly number[] | null;
  /** Every pick so far, in order. */
  picks: readonly ScenePick[];
  onClock: number | null;
  /** The ornament the viewer is looking at. */
  focus: number | null;
  /** The viewer's captain, once wrapped. */
  captain: number | null;
  /** Bag return per seat, in percent. */
  totals: readonly number[];
  /** When the race ends, in unix seconds; null outside a race. */
  endsAt: number | null;
  /** The race is over and `totals` are the final ones, so the field may finish. */
  over: boolean;
  winner: number | null;
}

export const EMPTY_SCENE: SceneModel = {
  phase: "title",
  names: [],
  bots: [],
  me: null,
  pack: null,
  picks: [],
  onClock: null,
  focus: null,
  captain: null,
  totals: [],
  endsAt: null,
  over: false,
  winner: null,
};

export const picksOf = (model: SceneModel, seat: number): number[] =>
  model.picks.filter((pick) => pick.seat === seat).map((pick) => pick.slot);
