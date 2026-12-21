import { EMPTY, ROUNDS, type RoomAccount, SEATS } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { TokenChip } from "@/components/token-chip";

import { seatLabel } from "./seats";

/** Pick number of the cell at `round` and first-round `position`, following the snake. */
function pickAt(round: number, position: number): number {
  return round * SEATS + (round % 2 === 0 ? position : SEATS - 1 - position);
}

interface BigBoardProps {
  room: RoomAccount;
  me: PublicKey | null;
}

/**
 * The draft board: one column per seat in first-round order, one row per round.
 * Each cell shows the token drafted with that pick, and the live pick is outlined.
 */
export function BigBoard({ room, me }: BigBoardProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] table-fixed border-collapse">
        <thead>
          <tr>
            <th className="w-16" />
            {room.order.map((seat) => (
              <th
                key={seat}
                scope="col"
                className="border-b border-line px-3 pb-3 text-left font-display text-lg font-extrabold"
              >
                {seatLabel(room, seat, me)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: ROUNDS }, (_, round) => (
            <tr key={round}>
              <th scope="row" className="pr-3 text-left text-sm font-medium text-mute">
                Round {round + 1}
              </th>
              {room.order.map((seat, position) => {
                const pick = pickAt(round, position);
                const slot = room.picks[pick]!;
                const onClock = pick === room.pickNo && slot === EMPTY;
                return (
                  <td key={seat} className="p-1">
                    <div
                      className={`flex h-16 items-center rounded-sm px-3 ${
                        onClock
                          ? "border-2 border-gold bg-board-raised"
                          : slot === EMPTY
                            ? "border border-dashed border-line"
                            : "bg-board"
                      }`}
                    >
                      {slot === EMPTY ? (
                        <span className={`tabular text-sm ${onClock ? "text-gold" : "text-mute"}`}>
                          {onClock ? "On the clock" : `Pick ${pick + 1}`}
                        </span>
                      ) : (
                        <TokenChip token={room.pack[slot]!} />
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
