import { SEATS } from "@bagdraft/sdk";
import { useMemo } from "react";

import { type ChartPoint, percentAxis, smoothPath } from "@/lib/chart";
import { type RaceSample, calm, sampleInterval, trailOf } from "@/lib/race-history";
import { tickLabel } from "@/scene/track";

/** Hat colours of the six drivers, so that a line and its sled match. */
const HAT_COLORS = ["#6fa8e0", "#5fc08d", "#e8626c", "#ad93de", "#e2b04a", "#ee8fb0"];
/** The line drawn on top is white, whoever it belongs to. */
const HERO_COLOR = "#ffffff";

/** The smallest spread the axis shows, so that tiny moves look tiny. */
const MIN_HIGH = 0.12;
const MIN_LOW = -0.06;

interface RaceChartProps {
  history: readonly RaceSample[];
  matchSeconds: number;
  /** The seat drawn on top: the viewer's, or the leader's when watching. */
  hero: number;
  summary: string;
}

const timeLabel = (seconds: number) =>
  seconds >= 3_600
    ? `${seconds / 3_600} hour`
    : seconds >= 60
      ? `${seconds / 60} min`
      : `${seconds} s`;

/** Every bag's return over the race, with the viewer's on top. */
export function RaceChart({ history, matchSeconds, hero, summary }: RaceChartProps) {
  const chart = useMemo(() => {
    const values = history.flatMap((sample) => sample.totals);
    const axis = percentAxis(Math.min(MIN_LOW, ...values), Math.max(MIN_HIGH, ...values));
    const x = (at: number) => (at / matchSeconds) * 100;
    const y = (value: number) => ((axis.max - value) / (axis.max - axis.min)) * 100;
    const place = (points: readonly ChartPoint[]): ChartPoint[] =>
      points.map(([at, value]) => [x(at), y(value)]);
    const interval = sampleInterval(matchSeconds);

    const lines = Array.from({ length: SEATS }, (_, seat) => {
      const { watched, gaps } = trailOf(history, seat, interval);
      return {
        seat,
        watched: watched.map((run) => smoothPath(place(calm(run)))).join(""),
        gaps: gaps.map((gap) => smoothPath(place(gap))).join(""),
      };
    }).sort((a, b) => Number(a.seat === hero) - Number(b.seat === hero));

    const now = history.at(-1)!;
    const head = { x: x(now.at), y: y(now.totals[hero] ?? 0) };
    return { axis, y, lines, head, zero: y(0) };
  }, [history, matchSeconds, hero]);

  return (
    <div role="img" aria-label={summary}>
      <div className="relative mt-3.5 mb-1 ml-12 h-56.25 portrait:mt-1 portrait:mb-0.5 portrait:ml-10 portrait:h-22.5">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
          className="absolute inset-0 size-full overflow-visible"
        >
          {chart.axis.ticks.map((tick) => {
            const zero = Math.abs(tick) < 1e-9;
            const y = chart.y(tick);
            return (
              <path
                key={tick}
                d={`M0 ${y}H100`}
                vectorEffect="non-scaling-stroke"
                className={zero ? "stroke-[#8fa3b8] stroke-[1.5]" : "stroke-[#22364e] stroke-1"}
              />
            );
          })}
          {chart.lines.map(({ seat, watched, gaps }) => {
            const mine = seat === hero;
            const line = {
              fill: "none",
              stroke: mine ? HERO_COLOR : HAT_COLORS[seat],
              strokeWidth: mine ? 3.5 : 1.75,
              strokeLinecap: "round",
              strokeLinejoin: "round",
              vectorEffect: "non-scaling-stroke",
            } as const;
            return (
              <g key={seat} opacity={mine ? 1 : 0.6}>
                {gaps && <path d={gaps} {...line} strokeWidth={1.5} strokeDasharray="2 6" />}
                {watched && <path d={watched} {...line} />}
              </g>
            );
          })}
        </svg>
        {chart.axis.ticks.map((tick) => {
          const zero = Math.abs(tick) < 1e-9;
          return (
            <span
              key={tick}
              className={`tabular absolute right-full mr-1.75 -translate-y-1/2 text-xs whitespace-nowrap ${
                zero ? "font-semibold text-white" : "text-mute"
              }`}
              style={{ top: `${chart.y(tick)}%` }}
            >
              {zero ? "0%" : tickLabel(tick, chart.axis.step)}
            </span>
          );
        })}
        <i
          className="absolute -mt-1.5 -ml-1.5 size-3 rounded-full"
          style={{
            left: `${chart.head.x}%`,
            top: `${chart.head.y}%`,
            background: HERO_COLOR,
            boxShadow: `0 0 0 3px ${HERO_COLOR}38, 0 1px 14px ${HERO_COLOR}bf`,
          }}
        />
      </div>
      <p className="mb-3 ml-12 flex justify-between text-xs text-mute portrait:mb-1 portrait:ml-10">
        <span>Start</span>
        <span>{timeLabel(matchSeconds / 2)}</span>
        <span>{timeLabel(matchSeconds)}</span>
      </p>
    </div>
  );
}
