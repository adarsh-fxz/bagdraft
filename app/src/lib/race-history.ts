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

const SMOOTH_STEP = 4;

/**
 * Thins a run and averages neighbours, so that single price ticks do not make the line
 * jagged. Its two ends stay exact.
 */
export function calm(run: readonly ChartPoint[]): ChartPoint[] {
  if (run.length <= 2) return [...run];
  const last = run.length - 1;
  const points: ChartPoint[] = [];
  for (let index = last; index > 0; index -= SMOOTH_STEP) {
    if (index === last) {
      points.unshift(run[index]!);
      continue;
    }
    const mean = (run[index - 1]![1] + run[index]![1] + run[index + 1]![1]) / 3;
    points.unshift([run[index]![0], mean]);
  }
  points.unshift(run[0]!);
  return points;
}
