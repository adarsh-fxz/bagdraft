import { ImageResponse } from "next/og";

import { OG, OG_SIZE, OgFrame } from "@/components/og/card";

export const alt = "BAGDRAFT: a fantasy draft of real tokens";
export const size = OG_SIZE;
export const contentType = "image/png";

const SAMPLE = [
  ["SOL", 0],
  ["WIF", 2],
  ["JUP", 1],
  ["BTC", 0],
  ["POPCAT", 2],
  ["TAO", 1],
] as const;

export default function Image() {
  return new ImageResponse(
    <OgFrame>
      <div style={{ display: "flex", fontSize: 128, fontWeight: 900, marginTop: 48 }}>
        Draft your bag.
      </div>
      <div style={{ display: "flex", fontSize: 34, color: OG.mute, marginTop: 16 }}>
        Six players snake-draft real tokens. Best bag at the bell takes the pot.
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: "auto" }}>
        {SAMPLE.map(([symbol, tier]) => (
          <div
            key={symbol}
            style={{
              display: "flex",
              background: OG.board,
              borderLeft: `8px solid ${OG.tiers[tier]}`,
              padding: "16px 22px",
              fontSize: 36,
              fontWeight: 800,
            }}
          >
            {symbol}
          </div>
        ))}
      </div>
    </OgFrame>,
    size,
  );
}
