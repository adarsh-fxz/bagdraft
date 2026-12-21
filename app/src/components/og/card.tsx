import type { ReactNode } from "react";

/** Brand colors for share images, which cannot read the app's CSS variables. */
export const OG = {
  navy: "#0d1726",
  board: "#142338",
  chalk: "#eaf0f6",
  mute: "#8fa3bb",
  gold: "#ffd23f",
  gain: "#3ddc97",
  loss: "#ff5c7a",
  tiers: ["#7cc4ff", "#b89cff", "#ff8a3d"],
} as const;

export const OG_SIZE = { width: 1200, height: 630 };

/** The frame shared by every share image: wordmark on top, content below. */
export function OgFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: OG.navy,
        color: OG.chalk,
        padding: "56px 64px",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", fontSize: 30, fontWeight: 800, letterSpacing: 2 }}>
        BAGDRAFT
      </div>
      {children}
    </div>
  );
}
