import {
  DELEGATION_PROGRAM_ID,
  type RoomSnapshot,
  payouts,
  roomPda,
  roomState,
  toBigInt,
} from "@bagdraft/sdk";

import { OG_SIZE } from "@/components/og/card";
import { inviteCard } from "@/components/og/invite-card";
import { resultCard } from "@/components/og/result-card";
import { baseConnection, client } from "@/lib/chain";
import { NO_NAMES, duration, usd } from "@/lib/format";
import { finalRanking, isOver, playersIn, viewRoom } from "@/lib/game";
import { fetchNames } from "@/lib/names";

export const alt = "A BAGDRAFT room: its result, or an invitation to race in it";
export const size = OG_SIZE;
export const contentType = "image/png";

/**
 * The room as Solana knows it. While a room is on the rollup this is an older copy, which
 * `delegated` tells apart; null when there is no room or Solana does not answer.
 */
async function readRoom(id: string): Promise<RoomSnapshot | null> {
  if (!/^\d+$/.test(id)) return null;
  try {
    const address = roomPda(BigInt(id));
    const info = await baseConnection.getAccountInfo(address);
    if (!info) return null;
    const delegated = info.owner.equals(DELEGATION_PROGRAM_ID);
    return { id: BigInt(id), address, account: client.decodeRoom(info.data), delegated };
  } catch {
    return null;
  }
}

/** An open room invites; one that has left for the rollup is worth watching. */
function invitation(id: string, room: RoomSnapshot | null) {
  if (room && roomState(room.account) === "cancelled") return invitation("", null);
  if (!room)
    return inviteCard({ title: id ? ["Race me in", `room ${id}`] : ["Fill your", "bag."] });
  if (room.delegated || roomState(room.account) !== "open") {
    return inviteCard({
      title: ["Watch", `room ${id}`],
      pitch: "Six bags of real tokens, one race on live prices.",
    });
  }
  return inviteCard({
    title: ["Race me in", `room ${id}`],
    facts: [
      { value: usd(payouts(room.account).winner), label: "in test dollars" },
      { value: duration(room.account.matchSeconds), label: "race" },
      { value: "Free", label: "to play" },
    ],
  });
}

/** The result of a finished room once it is back on Solana; an invitation before that. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await readRoom(id);
  if (!room || room.delegated || !isOver(roomState(room.account))) {
    return invitation(/^\d+$/.test(id) ? id : "", room);
  }

  const { account } = room;
  const names = await fetchNames(playersIn([account])).catch(() => NO_NAMES);
  const { seats } = viewRoom(room, null, names);
  const split = payouts(account);
  const prizes = [usd(split.winner), usd(split.runnerUp)];
  return resultCard({
    note: `Room ${id}, a ${duration(account.matchSeconds)} race for test dollars`,
    rows: finalRanking(account).map((index, place) => {
      const { name, slots, captain } = seats[index]!;
      return {
        seat: index,
        name,
        tokens: slots.map((slot) => account.pack[slot]!),
        captain: captain === null ? null : slots.indexOf(captain),
        score: Number(toBigInt(account.scores[index]!)),
        prize: prizes[place],
      };
    }),
  });
}
