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
    return {
      live,
      change: live === null ? null : change(day.open, live),
      points: live === null ? day.hours : [...day.hours, live],
      since: "24 hours ago",
    };
  }
  const first = observed[0];
  return {
    live,
    change: live === null || first === undefined ? null : change(first, live),
    points: observed,
    since: first === undefined ? "" : "Since you joined",
  };
}
