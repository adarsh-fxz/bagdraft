import {
  CATALOG,
  type RoomAccount,
  SEATS,
  isBot,
  roomState,
  seatSlots,
  toBigInt,
} from "@bagdraft/sdk";
import { ImageResponse } from "next/og";

import { OG, OG_SIZE, OgFrame } from "@/components/og/card";
import { client } from "@/lib/chain";
import { pct, shortKey } from "@/lib/format";

export const alt = "BAGDRAFT room results";
export const size = OG_SIZE;
export const contentType = "image/png";

function seatName(room: RoomAccount, seat: number): string {
  if (!isBot(room, seat)) return shortKey(room.seats[seat]!);
  let ordinal = 0;
  for (let index = 0; index <= seat; index++) if (isBot(room, index)) ordinal++;
  return `Bot ${ordinal}`;
}

async function finishedRoom(id: string): Promise<RoomAccount | null> {
  if (!/^\d+$/.test(id)) return null;
  try {
    const { account, delegated } = await client.fetchRoom(BigInt(id));
    const state = roomState(account);
    return !delegated && (state === "ended" || state === "settled") ? account : null;
  } catch {
    return null;
  }
}

/** Final standings once a room is back on Solana; a plain invite card before that. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await finishedRoom(id);

  if (!room) {
    return new ImageResponse(
      <OgFrame>
        <div style={{ display: "flex", fontSize: 112, fontWeight: 900, marginTop: 56 }}>
          {`Room ${id}`}
        </div>
        <div style={{ display: "flex", fontSize: 40, color: OG.mute, marginTop: 20 }}>
          Draft night is on. Take a seat and draft your bag.
        </div>
      </OgFrame>,
      size,
    );
  }

  const rows = Array.from({ length: SEATS }, (_, seat) => ({
    seat,
    score: Number(toBigInt(room.scores[seat]!)),
  }))
    .sort(
      (a, b) =>
        Number(b.seat === room.winner) - Number(a.seat === room.winner) ||
        Number(b.seat === room.runnerUp) - Number(a.seat === room.runnerUp) ||
        b.score - a.score,
    )
    .slice(0, 4);

  return new ImageResponse(
    <OgFrame>
      <div
        style={{ display: "flex", fontSize: 72, fontWeight: 900, marginTop: 24, color: OG.gold }}
      >
        {`${seatName(room, room.winner)} wins Room ${id}`}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 36 }}>
        {rows.map(({ seat, score }, rank) => (
          <div key={seat} style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 34 }}>
            <div style={{ display: "flex", width: 40, color: OG.mute, fontWeight: 800 }}>
              {String(rank + 1)}
            </div>
            <div style={{ display: "flex", width: 220, fontWeight: 800 }}>
              {seatName(room, seat)}
            </div>
            <div style={{ display: "flex", gap: 14, flexGrow: 1 }}>
              {seatSlots(room, seat).map((slot) => {
                const token = CATALOG[room.pack[slot]!]!;
                return (
                  <div
                    key={slot}
                    style={{
                      display: "flex",
                      borderLeft: `6px solid ${OG.tiers[token.tier]}`,
                      paddingLeft: 10,
                      fontWeight: 800,
                    }}
                  >
                    {room.captains[seat] === slot ? `${token.symbol} ×2` : token.symbol}
                  </div>
                );
              })}
            </div>
            <div
              style={{
                display: "flex",
                fontWeight: 900,
                color: score > 0 ? OG.gain : score < 0 ? OG.loss : OG.mute,
              }}
            >
              {pct(score)}
            </div>
          </div>
        ))}
      </div>
    </OgFrame>,
    size,
  );
}
