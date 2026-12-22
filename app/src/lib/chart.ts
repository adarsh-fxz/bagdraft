export type ChartPoint = readonly [x: number, y: number];

const number = (value: number) => value.toFixed(2);

/**
 * A smooth SVG path through `points`. The curve is monotone between neighbours, so it
 * never swings past a value that was not measured.
 */
export function smoothPath(points: readonly ChartPoint[]): string {
  if (points.length < 2) return "";
  const slope = (index: number) => {
    const [x0, y0] = points[index]!;
    const [x1, y1] = points[index + 1]!;
    return (y1 - y0) / (x1 - x0 || 1);
  };
  const last = points.length - 1;
  const tangents = points.map((_, index) => {
    if (index === 0 || index === last) return 0;
    const before = slope(index - 1);
    const after = slope(index);
    // A turning point stays flat; elsewhere the harmonic mean keeps the curve in bounds.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  let path = `M${number(points[0]![0])} ${number(points[0]![1])}`;
  for (let index = 1; index <= last; index++) {
    const [x0, y0] = points[index - 1]!;
    const [x1, y1] = points[index]!;
    const third = (x1 - x0) / 3;
    path +=
      `C${number(x0 + third)} ${number(y0 + tangents[index - 1]! * third)}` +
      ` ${number(x1 - third)} ${number(y1 - tangents[index]! * third)}` +
      ` ${number(x1)} ${number(y1)}`;
  }
  return path;
}

const STEPS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50];
const MAX_TICKS = 5.6;

export interface Axis {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

/** A percent axis around zero with round steps and at most five or so grid lines. */
export function percentAxis(low: number, high: number): Axis {
  const step = STEPS.find((candidate) => (high - low) / candidate <= MAX_TICKS) ?? 100;
  const max = Math.max(high * 1.08, step);
  const min = Math.min(low * 1.12, -step * 0.4);
  const ticks: number[] = [];
  for (let index = Math.ceil(min / step); index * step <= max + 1e-9; index++) {
    ticks.push(index * step);
  }
  return { min, max, step, ticks };
}
