import { type RoomSnapshot, payouts, roomState, toBigInt } from "@bagdraft/sdk";

import { OG, OG_SIZE, loadFace, loadOrnament, shareCard } from "@/components/og/card";
import { client } from "@/lib/chain";
import { pct, usd } from "@/lib/format";
import { finalRanking, viewRoom } from "@/lib/game";

export const alt = "The result of a BAGDRAFT room";
export const size = OG_SIZE;
export const contentType = "image/png";

const ROWS_SHOWN = 4;

async function finishedRoom(id: string): Promise<RoomSnapshot | null> {
  if (!/^\d+$/.test(id)) return null;
  try {
    const room = await client.fetchRoom(BigInt(id));
    const state = roomState(room.account);
    return !room.delegated && (state === "ended" || state === "settled") ? room : null;
  } catch {
    return null;
  }
}

function inviteCard(id: string) {
  return shareCard(
    "title",
    <div style={{ display: "flex", flexDirection: "column", width: 600, marginTop: 72 }}>
      <div style={{ display: "flex", fontSize: 92, lineHeight: 1, fontWeight: 800 }}>
        {`Room ${id}`}
      </div>
      <div style={{ display: "flex", fontSize: 31, lineHeight: 1.35, marginTop: 24, width: 520 }}>
        Take a sled, pick three real tokens and race five rivals on live prices.
      </div>
    </div>,
  );
}

/** The top of the final standings once a room is back on Solana; an invitation before that. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await finishedRoom(id);
  if (!room) return inviteCard(/^\d+$/.test(id) ? id : "");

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
                color: score > 0 ? OG.gain : score < 0 ? OG.loss : OG.mute,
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
