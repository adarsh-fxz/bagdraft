import {
  DELEGATION_PROGRAM_ID,
  type RoomSnapshot,
  payouts,
  roomPda,
  roomState,
  toBigInt,
} from "@bagdraft/sdk";

import { OG, OG_SIZE, loadFace, loadOrnament, shareCard } from "@/components/og/card";
import { baseConnection, client } from "@/lib/chain";
import { duration, pct, trend, usd } from "@/lib/format";
import { finalRanking, isOver, viewRoom } from "@/lib/game";

export const alt = "A BAGDRAFT room: its result, or an invitation to race in it";
export const size = OG_SIZE;
export const contentType = "image/png";

const ROWS_SHOWN = 4;
const TREND_COLOR = { "text-gain": OG.gain, "text-loss": OG.loss, "text-mute": OG.mute } as const;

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

/** The top of the final standings once a room is back on Solana; an invitation before that. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await readRoom(id);
  if (!room || room.delegated || !isOver(roomState(room.account))) {
    return invitation(/^\d+$/.test(id) ? id : "", room);
  }

  const { account } = room;
  const { seats } = viewRoom(room, null);
  const order = finalRanking(account);
  const split = payouts(account);
  const prizes = [usd(split.winner), usd(split.runnerUp)];
  const rows = await Promise.all(
    order.slice(0, ROWS_SHOWN).map(async (index) => {
      const seat = seats[index]!;
      const [face, ...ornaments] = await Promise.all([
        loadFace(index),
        ...seat.slots.map((slot) => loadOrnament(account.pack[slot]!)),
      ]);
      return { index, seat, face, ornaments, score: Number(toBigInt(account.scores[index]!)) };
    }),
  );

  return shareCard(
    "dawn",
    <div style={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
      <div
        style={{
          display: "flex",
          fontSize: 76,
          lineHeight: 1,
          fontWeight: 800,
          color: OG.ink,
          marginTop: 22,
        }}
      >
        {`${seats[order[0]!]!.name} wins ${prizes[0]}`}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: "auto",
          padding: "10px 32px",
          borderRadius: 24,
          background: OG.board,
        }}
      >
        {rows.map(({ index, seat, face, ornaments, score }, place) => (
          <div
            key={index}
            style={{
              display: "flex",
              alignItems: "center",
              height: 86,
              fontSize: 32,
              borderTop: place === 0 ? "none" : `1px solid ${OG.line}`,
            }}
          >
            <div style={{ display: "flex", width: 44, color: OG.mute }}>{String(place + 1)}</div>
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer. */}
            <img alt="" src={face} width={60} height={60} />
            <div style={{ display: "flex", marginLeft: 22, flexGrow: 1 }}>{seat.name}</div>
            {seat.slots.map((slot, pick) => (
              <div key={slot} style={{ display: "flex", position: "relative", marginLeft: 14 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer. */}
                <img alt="" src={ornaments[pick]} width={58} height={69} />
                {seat.captain === slot && (
                  <div
                    style={{
                      display: "flex",
                      position: "absolute",
                      right: -8,
                      bottom: 0,
                      padding: "2px 8px",
                      borderRadius: 14,
                      fontSize: 18,
                      fontWeight: 800,
                      background: OG.gold,
                      color: OG.ink,
                    }}
                  >
                    ×2
                  </div>
                )}
              </div>
            ))}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                flexShrink: 0,
                width: 170,
                color: TREND_COLOR[trend(score)],
              }}
            >
              {pct(score)}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                flexShrink: 0,
                width: 110,
                fontWeight: 800,
                color: OG.gold,
              }}
            >
              {prizes[place] ?? ""}
            </div>
          </div>
        ))}
      </div>
    </div>,
    { final: true },
  );
}
