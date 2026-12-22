import type { Day } from "./market";

const PPM = 1_000_000;

export interface PriceLine {
  /** The game's own oracle price in dollars. */
  live: number | null;
  /** Change since the start of the line in ppm. */
  change: number | null;
  points: readonly number[];
  /** Caption of the line's left end. */
  since: string;
}

/** Exchanges can price a thinly traded token this differently, but not a liquid one. */
const LEVEL_GAP = 0.03;

/**
 * Brings the source's day to the level of the oracle where the two follow different
 * markets. Otherwise the step between them would pass for a price move.
 */
function levelled(day: Day, live: number): Day {
  const level = live / day.last;
  if (Math.abs(level - 1) <= LEVEL_GAP) return day;
  return { open: day.open * level, last: live, hours: day.hours.map((price) => price * level) };
}

const change = (from: number, to: number) => (to / from - 1) * PPM;

/**
 * A token's last day, ending at the live oracle price. Without a day of history the line
 * shows the oracle prices `observed` since the player arrived.
 */
export function priceLine(
  live: number | null,
  day: Day | null,
  observed: readonly number[] = [],
): PriceLine {
  if (day) {
    const since = "24 hours ago";
    if (live === null) return { live, change: null, points: day.hours, since };
    const { open, hours } = levelled(day, live);
    return { live, change: change(open, live), points: [...hours, live], since };
  }
  const first = observed[0];
  return {
    live,
    change: live === null || first === undefined ? null : change(first, live),
    points: observed,
    since: first === undefined ? "" : "Since you joined",
  };
}
