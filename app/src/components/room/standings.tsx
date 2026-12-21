import {
  type RoomAccount,
  SEATS,
  isBot,
  pickReturnPpm,
  revealedCaptain,
  roomState,
  seatSlots,
  toBigInt,
} from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { TokenChip } from "@/components/token-chip";
import { pct, trend } from "@/lib/format";

import { seatLabel } from "./seats";

interface StandingsProps {
  room: RoomAccount;
  me: PublicKey | null;
  /** Raw price per pack slot to score against: live prices, or the recorded exit prices. */
  prices: readonly (bigint | null)[];
  /** The viewer's own sealed captain, shown as theirs before the reveal. */
  mySealedCaptain?: number | null;
}

/**
 * Every bag ranked by return, with each pick's own move. Captains count twice once
 * revealed at the final bell; after it, totals are the scores recorded on-chain.
 */
export function Standings({ room, me, prices, mySealedCaptain = null }: StandingsProps) {
  const final = roomState(room) === "ended" || roomState(room) === "settled";
  const rows = Array.from({ length: SEATS }, (_, seat) => {
    const captain = revealedCaptain(room, seat);
    const picks = seatSlots(room, seat).map((slot) => {
      const exit = prices[slot];
      const change = exit == null ? null : pickReturnPpm(toBigInt(room.entryPrices[slot]!), exit);
      return { slot, change, captain: captain === slot };
    });
    const total = final
      ? Number(toBigInt(room.scores[seat]!))
      : picks.reduce((sum, pick) => sum + (pick.change ?? 0), 0);
    return { seat, picks, total };
  }).sort((a, b) =>
    final
      ? Number(b.seat === room.winner) - Number(a.seat === room.winner) ||
        Number(b.seat === room.runnerUp) - Number(a.seat === room.runnerUp) ||
        b.total - a.total
      : b.total - a.total,
  );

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
                <TokenChip
                  key={pick.slot}
                  token={room.pack[pick.slot]!}
                  change={pick.change}
                  captain={pick.captain || (mine && pick.slot === mySealedCaptain)}
                />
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
