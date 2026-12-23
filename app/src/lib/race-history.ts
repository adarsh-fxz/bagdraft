import type { ChartPoint } from "./chart";

/** Bag returns of every seat in percent at one moment of a race. */
export interface RaceSample {
  /** Seconds since the opening bell. */
  at: number;
  totals: number[];
}

/** Enough points for a smooth line; longer races are sampled less often. */
const MAX_SAMPLES = 240;
/** Samples further apart than this many intervals were not watched. */
const GAP_INTERVALS = 6;

export const sampleInterval = (matchSeconds: number) => Math.max(1, matchSeconds / MAX_SAMPLES);

/** Every bag starts at zero by definition, whether or not it was watched. */
export const newHistory = (seats: number): RaceSample[] => [
  { at: 0, totals: new Array<number>(seats).fill(0) },
];

export function addSample(
  history: readonly RaceSample[],
  sample: RaceSample,
  interval: number,
): readonly RaceSample[] {
  const last = history.at(-1);
  // Returning the same array lets React skip the update.
  if (last && sample.at - last.at < interval) return history;
  return [...history, sample];
}

/**
 * Ends the history on the final result. A sample taken just before it makes room, because
 * the line has to end where the published scores are.
 */
export function endWith(
  history: readonly RaceSample[],
  final: RaceSample,
  interval: number,
): readonly RaceSample[] {
  const last = history.at(-1);
  if (last?.at === final.at && last.totals.every((total, seat) => total === final.totals[seat])) {
    return history;
  }
  return [...history.filter(({ at }) => at === 0 || final.at - at >= interval), final];
}

export interface Trail {
  /** Runs that were watched without a break. */
  watched: ChartPoint[][];
  /** Straight links across the time that was not. */
  gaps: ChartPoint[][];
}

/** One seat's line, split where nobody was watching. */
export function trailOf(history: readonly RaceSample[], seat: number, interval: number): Trail {
  const trail: Trail = { watched: [], gaps: [] };
  let run: ChartPoint[] = [];
  history.forEach(({ at, totals }, index) => {
    const point: ChartPoint = [at, totals[seat] ?? 0];
    const previous = history[index - 1];
    if (previous && at - previous.at > interval * GAP_INTERVALS) {
      trail.watched.push(run);
      trail.gaps.push([run.at(-1)!, point]);
      run = [];
    }
    run.push(point);
  });
  trail.watched.push(run);
  return trail;
}

/** A line has about this many points at most, so a long race looks as calm as a short one. */
const CALM_POINTS = 24;
const MIN_STEP = 4;

/** How many samples become one point of the line. */
export const calmStep = (matchSeconds: number) =>
  Math.max(MIN_STEP, Math.round(matchSeconds / sampleInterval(matchSeconds) / CALM_POINTS));

/**
 * Thins a run to every `step`th sample and averages the samples around it, so that single
 * price ticks do not make the line jagged. Its two ends stay exact. Points are counted from
 * the start: what has been drawn stays where it is while the race goes on.
 */
export function calm(run: readonly ChartPoint[], step: number): ChartPoint[] {
  const last = run.length - 1;
  if (last < 2) return [...run];
  const reach = Math.floor(step / 2);
  const points: ChartPoint[] = [run[0]!];
  for (let index = step; index + reach < last; index += step) {
    const around = run.slice(index - reach, index + reach + 1);
    const mean = around.reduce((sum, [, value]) => sum + value, 0) / around.length;
    points.push([run[index]![0], mean]);
  }
  points.push(run[last]!);
  return points;
}
