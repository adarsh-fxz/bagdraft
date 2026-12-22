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
  captain: number | null;
  onSnowball: (seat: number) => void;
}

function RaceClock({ endsAt }: { endsAt: number }) {
  const left = endsAt - useNow();
  return (
    <div className="pointer-events-none! absolute top-4 left-130 mt-(--lift) flex -translate-x-1/2 items-baseline gap-3 portrait:top-17.5 portrait:left-4 portrait:translate-x-0 portrait:gap-2">
      {left > 0 ? (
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
  const { room, game, pack, prices, totals, captain, onSnowball } = props;
  const percents = totals?.map((total) => total / PPM_PER_PERCENT) ?? null;
  const history = useRaceHistory(game, percents);
  const order = ranking(totals ?? game.seats.map(() => 0));
  const leader = order[0]!;
  const { me } = game;
  const place = me === null ? 0 : order.indexOf(me) + 1;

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
      <RaceClock endsAt={game.endsAt} />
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
            <li key={seat} className="flex flex-1">
              <SeatRow
                seat={seat}
                place={index + 1}
                name={game.seats[seat]!.name}
                tightName={game.seats[seat]!.tightName}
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
                  {slot === captain && (
                    <span
                      title="Your captain counts double when the race ends"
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
          Captains count double at the finish.
        </p>
      </section>
    </>
  );
}

interface SeatRowProps {
  seat: number;
  place: number;
  name: string;
  tightName: string;
  total: number | null;
  mine: boolean;
  canThrow: boolean;
  onThrow: () => void;
}

const ROW =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-base font-semibold portrait:gap-1.5 portrait:px-1.5 portrait:text-sm";

function SeatRow(props: SeatRowProps) {
  const { seat, place, name, tightName, total, mine, canThrow, onThrow } = props;
  const content: ReactNode = (
    <>
      <span className="tabular w-4 text-mute portrait:hidden">{place}</span>
      <Face seat={seat} size={9} className="portrait:size-7!" />
      <span className="whitespace-nowrap portrait:hidden">{name}</span>
      <span className="hidden whitespace-nowrap portrait:inline">{tightName}</span>
      {canThrow && (
        <span className="ml-1 text-xs font-medium text-mute opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 portrait:hidden">
          Throw snow
        </span>
      )}
      <span className={`tabular ml-auto font-bold ${trend(total ?? 0)}`}>
        {total === null ? "…" : pct(total)}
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
      aria-label={`Throw a snowball at ${name}, ${ordinal(place)} with ${pct(total ?? 0)}`}
      className={`${ROW} group transition-colors hover:bg-[#182a41]`}
    >
      {content}
    </button>
  );
}
