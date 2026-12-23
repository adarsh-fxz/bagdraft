import { SEATS } from "@bagdraft/sdk";

import { OG, OG_SIZE, loadFace, shareCard } from "./card";

interface Invitation {
  /** The headline, line by line. */
  title: readonly string[];
  pitch?: string;
  /** Up to three short facts, such as the length of the race. */
  facts?: readonly { value: string; label: string }[];
}

const PITCH = "Draft three real tokens, then race them on live prices.";
const FACE = 66;

/** An invitation: words on the night scene, the six drivers, and what a friend wants to know. */
export async function inviteCard({ title, pitch = PITCH, facts = [] }: Invitation) {
  const faces = await Promise.all(Array.from({ length: SEATS }, (_, seat) => loadFace(seat)));
  return shareCard(
    "title",
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, ...OG_SIZE }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 60,
          top: 102,
          width: 560,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 80,
            lineHeight: 1,
            fontWeight: 800,
          }}
        >
          {title.map((line) => (
            <div key={line} style={{ display: "flex", whiteSpace: "nowrap" }}>
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 29, lineHeight: 1.3, marginTop: 14, width: 470 }}>
          {pitch}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 60,
          bottom: 38,
          width: 468,
          padding: "16px 24px 18px",
          borderRadius: 28,
          background: OG.board,
          boxShadow: "0 24px 50px rgba(3, 10, 20, 0.35)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {faces.map((face, seat) => (
            // eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer.
            <img key={seat} alt="" src={face} width={FACE} height={FACE} />
          ))}
        </div>
        {facts.length > 0 && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 12,
              paddingTop: 12,
              borderTop: `1px solid ${OG.line}`,
            }}
          >
            {facts.map(({ value, label }) => (
              <div key={label} style={{ display: "flex", flexDirection: "column" }}>
                <div
                  style={{
                    display: "flex",
                    fontSize: 40,
                    lineHeight: 1.1,
                    fontWeight: 800,
                    color: OG.gold,
                  }}
                >
                  {value}
                </div>
                <div style={{ display: "flex", fontSize: 22, color: OG.mute }}>{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>,
  );
}
