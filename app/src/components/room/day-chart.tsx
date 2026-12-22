import { useMemo } from "react";

import { type ChartPoint, smoothPath } from "@/lib/chart";

const WIDTH = 100;
const HEIGHT = 40;
const PADDING = 3;

interface DayChartProps {
  prices: readonly number[];
  rising: boolean;
  /** What the left end of the line stands for. */
  since: string;
}

/** A token's price line, stretched to fill its box. */
export function DayChart({ prices, rising, since }: DayChartProps) {
  const path = useMemo(() => {
    const low = Math.min(...prices);
    const range = Math.max(...prices) - low;
    const points = prices.map((price, index): ChartPoint => {
      const x = (index / Math.max(1, prices.length - 1)) * WIDTH;
      const height = range > 0 ? (price - low) / range : 0.5;
      return [x, HEIGHT - PADDING - height * (HEIGHT - 2 * PADDING)];
    });
    return smoothPath(points);
  }, [prices]);

  return (
    <figure aria-hidden className={rising ? "text-gain" : "text-loss"}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="mt-2.5 block h-20 w-full overflow-visible"
      >
        {path && (
          <>
            <path
              d={`${path}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`}
              className="fill-current opacity-14"
            />
            <path
              d={path}
              vectorEffect="non-scaling-stroke"
              className="fill-none stroke-current stroke-[2.5]"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-mute">
        <span>{since}</span>
        <span>Now</span>
      </figcaption>
    </figure>
  );
}
