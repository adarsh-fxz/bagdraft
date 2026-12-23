import {
  DELEGATION_PROGRAM_ID,
  type RoomSnapshot,
  payouts,
  roomPda,
  roomState,
  toBigInt,
} from "@bagdraft/sdk";

import { OG, OG_SIZE, shareCard } from "@/components/og/card";
import { resultCard } from "@/components/og/result-card";
import { baseConnection, client } from "@/lib/chain";
import { duration, usd } from "@/lib/format";
import { finalRanking, isOver, viewRoom } from "@/lib/game";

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

interface WordsProps {
  title: readonly string[];
  children: string;
  facts?: readonly { value: string; label: string }[];
}

/** Words on the night scene: a headline by lines, a sentence, and up to three facts. */
function words({ title, children, facts = [] }: WordsProps) {
  return shareCard(
    "title",
    <div style={{ display: "flex", flexDirection: "column", width: 580, marginTop: 44 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 82,
          lineHeight: 1.02,
          fontWeight: 800,
        }}
      >
        {title.map((line) => (
          <div key={line} style={{ display: "flex" }}>
            {line}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", fontSize: 30, lineHeight: 1.35, marginTop: 22, width: 480 }}>
        {children}
      </div>
      {facts.length > 0 && (
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            marginTop: 40,
            padding: "20px 6px",
            borderRadius: 24,
            background: OG.board,
          }}
        >
          {facts.map(({ value, label }, index) => (
            <div
              key={label}
              style={{
                display: "flex",
                flexDirection: "column",
                padding: "0 28px",
                borderLeft: index === 0 ? "none" : `1px solid ${OG.line}`,
              }}
            >
              <div style={{ display: "flex", fontSize: 40, fontWeight: 800, color: OG.gold }}>
                {value}
              </div>
              <div style={{ display: "flex", fontSize: 23, marginTop: 2, color: OG.mute }}>
                {label}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>,
  );
}

const PITCH = "Draft three real tokens, then race them on live prices.";

/** An open room invites; one that has left for the rollup is worth watching. */
function invitation(id: string, room: RoomSnapshot | null) {
  if (room && roomState(room.account) === "cancelled") return invitation("", null);
  if (!room)
    return words({
      title: id ? ["Race me in", `room ${id}`] : ["Fill your", "bag."],
      children: PITCH,
    });
  if (room.delegated || roomState(room.account) !== "open") {
    return words({
      title: ["Watch", `room ${id}`],
      children: "Six bags of real tokens, one race on live prices.",
    });
  }
  return words({
    title: ["Race me in", `room ${id}`],
    children: PITCH,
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
  const { seats } = viewRoom(room, null);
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
