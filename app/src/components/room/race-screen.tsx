"use client";

import { type RoomSnapshot, catalogToken } from "@bagdraft/sdk";
import type { ReactNode } from "react";

import { Face, Ornament } from "@/components/ui/sprites";
import { useNow } from "@/hooks/use-now";
import { clock, ordinal, pct, trend } from "@/lib/format";
import { type Game, ranking, slotReturn } from "@/lib/game";

import { RaceChart } from "./race-chart";
import { useRaceHistory } from "./use-race-history";

const PPM_PER_PERCENT = 10_000;

interface RaceScreenProps {
  room: RoomSnapshot;
  game: Game;
  pack: readonly number[];
  prices: readonly (bigint | null)[];
  /** Bag returns in ppm; null until the first prices arrive. */
  totals: readonly number[] | null;
  /** The published order once the race has ended; prices and totals are then final too. */
  finalOrder: readonly number[] | null;
  onSnowball: (seat: number) => void;
}

function RaceClock({ endsAt, over }: { endsAt: number; over: boolean }) {
  const left = endsAt - useNow();
  return (
    <div className="pointer-events-none! absolute top-4 left-130 mt-(--lift) flex -translate-x-1/2 items-baseline gap-3 portrait:top-17.5 portrait:left-4 portrait:translate-x-0 portrait:gap-2">
      {left > 0 && !over ? (
        <>
          <span
            role="timer"
            className="tabular text-6xl leading-none font-extrabold tracking-tight portrait:text-4xl"
          >
            {clock(left)}
          </span>
          <span className="text-base text-[#d3dfea] portrait:text-sm">left in the race</span>
        </>
      ) : (
        <span className="font-display text-4xl font-extrabold portrait:text-2xl">
          Photo finish…
        </span>
      )}
    </div>
  );
}

/** Six sleds on live prices, with the standings beside the track. */
export function RaceScreen(props: RaceScreenProps) {
  const { room, game, pack, prices, totals, finalOrder, onSnowball } = props;
  const over = finalOrder !== null;
  const percents = totals?.map((total) => total / PPM_PER_PERCENT) ?? null;
  const history = useRaceHistory(game, percents, over);
  const order = finalOrder ?? ranking(totals ?? game.seats.map(() => 0));
  const leader = order[0]!;
  const { me } = game;
  const place = me === null ? 0 : order.indexOf(me) + 1;

  const captainOf = (seat: number) => {
    const { captain } = game.seats[seat]!;
    return captain === null ? null : pack[captain]!;
  };

  const title =
    me === null
      ? `${game.seats[leader]!.name} is in front`
      : place === 1
        ? "You’re in front"
        : `You’re ${ordinal(place)}`;
  const summary = `Race chart. ${order
    .map((seat) => `${game.seats[seat]!.name} ${pct(totals?.[seat] ?? 0)}`)
    .join(", ")}`;

  return (
    <>
      <RaceClock endsAt={game.endsAt} over={over} />
      <section className="absolute top-25 right-10 bottom-8 mr-(--reach) flex w-90 flex-col rounded-2xl bg-board p-5 pb-4 shadow-panel portrait:right-auto portrait:left-1/2 portrait:top-135 portrait:bottom-2 portrait:w-[min(100vw-16px,var(--u)*46)] portrait:-translate-x-1/2 portrait:p-3 portrait:pb-2">
        <h2 className="px-1 font-display text-2xl font-extrabold portrait:hidden">{title}</h2>
        <RaceChart
          history={history}
          matchSeconds={game.matchSeconds}
          hero={me ?? leader}
          summary={summary}
        />
        <ol className="flex flex-1 flex-col border-t border-line pt-2 portrait:grid portrait:grid-cols-2 portrait:gap-x-1.5 portrait:pt-1">
          {order.map((seat, index) => (
            <li key={seat} className="flex min-w-0 flex-1">
              <SeatRow
                seat={seat}
                place={index + 1}
                name={game.seats[seat]!.name}
                captain={captainOf(seat)}
                total={totals?.[seat] ?? null}
                mine={seat === me}
                canThrow={me !== null && seat !== me}
                onThrow={() => onSnowball(seat)}
              />
            </li>
          ))}
        </ol>
        {me !== null && (
          <ul className="mt-2 flex gap-2 border-t border-line pt-3 portrait:hidden">
            {game.seats[me]!.slots.map((slot) => {
              const change = slotReturn(room.account, slot, prices[slot]);
              return (
                <li
                  key={slot}
                  className="relative flex flex-1 flex-col items-center text-xs leading-snug font-semibold"
                >
                  <Ornament token={pack[slot]!} size={11} />
                  {catalogToken(pack[slot]!).symbol}
                  <span className={`tabular font-bold ${trend(change ?? 0)}`}>
                    {change === null ? "…" : pct(change)}
                  </span>
                  {slot === game.seats[me]!.captain && (
                    <span
                      title="Your captain counts double"
                      className="absolute top-0 right-1 text-sm font-extrabold text-gold"
                    >
                      ×2
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2.5 text-center text-xs text-mute portrait:hidden">
          Every captain counts double.
        </p>
      </section>
    </>
  );
}

interface SeatRowProps {
  seat: number;
  place: number;
  name: string;
  /** Catalog index of the seat's captain. */
  captain: number | null;
  total: number | null;
  mine: boolean;
  canThrow: boolean;
  onThrow: () => void;
}

const ROW =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-base font-semibold portrait:gap-1.5 portrait:px-1.5 portrait:text-sm";

function SeatRow(props: SeatRowProps) {
  const { seat, place, name, captain, total, mine, canThrow, onThrow } = props;
  const symbol = captain === null ? null : catalogToken(captain).symbol;
  const score = <span className={trend(total ?? 0)}>{total === null ? "…" : pct(total)}</span>;
  const content: ReactNode = (
    <>
      <span className="tabular w-4 text-mute portrait:hidden">{place}</span>
      <Face seat={seat} size={9} className="portrait:size-7!" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate">{name}</span>
        <span className="tabular hidden font-bold portrait:block">{score}</span>
      </span>
      {canThrow && (
        <span className="ml-1 hidden shrink-0 text-xs font-medium text-mute group-hover:inline group-focus-visible:inline portrait:hidden!">
          Throw snow
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-3 portrait:gap-2.5">
        {captain !== null && (
          <span
            title={`${symbol} counts double`}
            className={`relative portrait:block! ${
              canThrow ? "group-hover:hidden group-focus-visible:hidden" : ""
            }`}
          >
            <span className="sr-only">{`Captain ${symbol}`}</span>
            <Ornament
              token={captain}
              size={8.5}
              className="portrait:[--size:calc(var(--spacing)*5.75)]!"
            />
            <span
              aria-hidden
              className="absolute -right-1.5 -bottom-0.5 rounded-full bg-gold px-1 text-[max(9px,calc(var(--u)*1))] leading-normal font-extrabold text-ink portrait:px-0.75 portrait:text-[8px]"
            >
              ×2
            </span>
          </span>
        )}
        <span className="tabular font-bold portrait:hidden">{score}</span>
      </span>
    </>
  );
  if (!canThrow) {
    return <div className={`${ROW} ${mine ? "bg-board-raised" : ""}`}>{content}</div>;
  }
  return (
    <button
      type="button"
      onClick={onThrow}
      aria-label={`Throw a snowball at ${name}, ${ordinal(place)} with ${pct(total ?? 0)}${
        symbol ? `, captain ${symbol}` : ""
      }`}
      className={`${ROW} group transition-colors hover:bg-[#182a41]`}
    >
      {content}
    </button>
  );
}
