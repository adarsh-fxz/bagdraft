import { EMPTY, SEATS } from "@bagdraft/sdk";

import { at } from "@/components/game/stage-position";
import { Ornament } from "@/components/ui/sprites";
import type { Game } from "@/lib/game";
import { SLED_SPACING, sledPoint } from "@/scene/layout";

const ROUNDS = 3;

const nameAt = (seat: number) => {
  const { x, y } = sledPoint(seat, "landscape");
  return at(x, y + SLED_SPACING / 20);
};

/** Names under the sleds. On a phone only the viewer's sled fits, so rivals become rows. */
export function SledNames({ game }: { game: Game }) {
  const front = game.me ?? 0;
  const rivals = Array.from({ length: SEATS }, (_, seat) => seat).filter((seat) => seat !== front);

  return (
    <>
      <ul className="contents portrait:hidden">
        {Array.from({ length: SEATS }, (_, seat) => {
          const taken = game.seats[seat];
          const active = seat === game.onClock;
          return (
            <li
              key={seat}
              style={nameAt(seat)}
              className={`pointer-events-none! absolute flex h-7.5 -translate-x-1/2 items-center rounded-full px-3.5 text-sm font-bold whitespace-nowrap transition-colors ${
                active
                  ? "bg-gold text-ink"
                  : taken
                    ? "bg-ink/86"
                    : "bg-ink/50 font-medium text-mute"
              }`}
            >
              {taken?.name ?? "Free sled"}
            </li>
          );
        })}
      </ul>

      <ul className="absolute top-179.25 right-3 left-53 hidden portrait:block">
        {rivals.map((seat) => {
          const taken = game.seats[seat];
          return (
            <li
              key={seat}
              className={`flex h-[calc(var(--u)*2.42)] items-center rounded-full pr-0.5 pl-2 text-xs font-semibold text-[#0f2136] ${
                seat === game.onClock ? "bg-gold" : ""
              }`}
            >
              <span className={`mr-1 truncate ${taken ? "" : "opacity-60"}`}>
                {taken?.name ?? "Free sled"}
              </span>
              <span className="ml-auto flex shrink-0 gap-0.75">
                {Array.from({ length: ROUNDS }, (_, round) => {
                  const token = game.pack?.[taken?.slots[round] ?? EMPTY];
                  return (
                    <span
                      key={round}
                      className="grid size-5.5 place-items-center overflow-hidden rounded-full bg-[#0f2136]/16"
                    >
                      {token !== undefined && (
                        <Ornament token={token} size={5.75} className="-mt-0.75" />
                      )}
                    </span>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
