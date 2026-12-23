"use client";

import { CAPTAIN_LOCK_SECONDS, catalogToken } from "@bagdraft/sdk";

import { Countdown, CountdownBar, Headline } from "@/components/game/headline";
import { Button } from "@/components/ui/button";
import { useOrientation } from "@/hooks/use-orientation";
import type { Game } from "@/lib/game";
import { GIFTS } from "@/scene/layout";

import type { Captain } from "./use-captain";

interface CaptainScreenProps {
  game: Game;
  seat: number;
  pack: readonly number[];
  captain: Captain;
}

/** Three gift boxes: the wrapped token counts double in the race. */
export function CaptainScreen({ game, seat, pack, captain }: CaptainScreenProps) {
  const { xs } = GIFTS[useOrientation()];
  const endsAt = game.turnStartedAt + CAPTAIN_LOCK_SECONDS;

  return (
    <>
      <Headline countdown={<Countdown endsAt={endsAt} length={CAPTAIN_LOCK_SECONDS} />}>
        Wrap your captain
      </Headline>
      <CountdownBar endsAt={endsAt} length={CAPTAIN_LOCK_SECONDS} />
      <ul className="contents">
        {game.seats[seat]!.slots.map((slot, index) => {
          const { symbol } = catalogToken(pack[slot]!);
          const wrapped = captain.slot === slot;
          return (
            <li
              key={slot}
              style={{ left: `calc(var(--u) * ${xs[index]})` }}
              className="absolute top-193.75 w-55 -translate-x-1/2 portrait:top-165 portrait:w-28.5"
            >
              <Button
                variant="quiet"
                aria-pressed={wrapped}
                disabled={captain.wrapping !== null || wrapped}
                onClick={() => captain.wrap(slot)}
                className={`w-full px-0! portrait:h-12 portrait:text-sm ${
                  wrapped ? "bg-gold! text-ink!" : ""
                }`}
              >
                {captain.wrapping === slot ? (
                  "Wrapping…"
                ) : wrapped ? (
                  <>
                    {symbol}
                    <span className="whitespace-pre portrait:sr-only"> is captain</span>
                  </>
                ) : (
                  `Wrap ${symbol}`
                )}
              </Button>
            </li>
          );
        })}
      </ul>
      <p
        aria-live="polite"
        className={`absolute inset-x-0 top-210.5 text-center text-lg portrait:inset-x-5 portrait:top-31 portrait:text-base ${
          captain.error ? "text-loss" : "text-[#d3dfea]"
        }`}
      >
        {captain.error ??
          (captain.slot === null
            ? "It counts double, and stays secret until the race starts. No choice means your first pick."
            : "The race starts in a moment.")}
      </p>
    </>
  );
}
