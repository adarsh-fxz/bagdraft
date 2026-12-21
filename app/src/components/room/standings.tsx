import { type RoomAccount, SEATS, isBot, pickReturnPpm, seatSlots, toBigInt } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { TokenChip } from "@/components/token-chip";
import { pct, trend } from "@/lib/format";

import { seatLabel } from "./seats";

interface StandingsProps {
  room: RoomAccount;
  me: PublicKey | null;
  /** Raw price per pack slot to score against: live prices, or the recorded exit prices. */
  prices: readonly (bigint | null)[];
}

/** Every bag ranked by return, with each pick's own move. */
export function Standings({ room, me, prices }: StandingsProps) {
  const rows = Array.from({ length: SEATS }, (_, seat) => {
    const picks = seatSlots(room, seat).map((slot) => {
      const exit = prices[slot];
      const change = exit == null ? null : pickReturnPpm(toBigInt(room.entryPrices[slot]!), exit);
      return { slot, change };
    });
    const total = picks.reduce((sum, pick) => sum + (pick.change ?? 0), 0);
    return { seat, picks, total };
  }).sort((a, b) => b.total - a.total);

  return (
    <ol className="divide-y divide-line border-y border-line">
      {rows.map((row, rank) => {
        const mine = me !== null && !isBot(room, row.seat) && room.seats[row.seat]!.equals(me);
        return (
          <li
            key={row.seat}
            className={`grid grid-cols-[3rem_9rem_1fr_7rem] items-center gap-4 py-4 ${
              mine ? "bg-board-raised" : ""
            }`}
          >
            <span className="tabular pl-3 font-display text-3xl font-black text-mute">
              {rank + 1}
            </span>
            <span className="font-display text-2xl font-extrabold">
              {seatLabel(room, row.seat, me)}
            </span>
            <span className="flex flex-wrap gap-x-6 gap-y-2">
              {row.picks.map((pick) => (
                <TokenChip key={pick.slot} token={room.pack[pick.slot]!} change={pick.change} />
              ))}
            </span>
            <span
              className={`tabular pr-3 text-right font-display text-3xl font-black ${trend(row.total)}`}
            >
              {pct(row.total)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
