import { pct, trend } from "@/lib/format";
import { BERRY, GOLD, HATS } from "@/scene/foil";
import { RESTING, SLED } from "@/scene/layout";

import { OG, OG_SIZE, loadBagFront, loadFace, loadOrnament, loadSled, shareCard } from "./card";

export interface ResultRow {
  /** Decides the face and the sled. */
  seat: number;
  name: string;
  /** Catalog indices of the three tokens, in the order they were picked. */
  tokens: readonly number[];
  /** Which of the three is the captain. */
  captain: number | null;
  /** Bag return in ppm. */
  score: number;
  prize?: string;
}

interface Result {
  /** Above the standings, such as the room and the length of its race. */
  note: string;
  /** From first to last. */
  rows: readonly ResultRow[];
}

const TREND_COLOR = { "text-gain": OG.gain, "text-loss": OG.loss, "text-mute": OG.mute } as const;
const RAISED = "#1d314b";

const BOARD = { left: 544, top: 36, width: 620 };
const ROW_HEIGHT = 82;

/** The sled picture is this wide and stands on the snow at the lower left. */
const STAND = { left: 26, top: 274, width: 520 };
const SCALE = STAND.width / SLED.width;
/** An ornament picture: 2.6 radii wide, with the ball's centre a little below its middle. */
const BALL = {
  width: SLED.bag.ball * SCALE * 2.6,
  height: SLED.bag.ball * SCALE * 2.6 * (310 / 260),
  centre: 168 / 310,
};

/** Confetti around the winner: position, turn and which foil. The right side is the board's. */
const CONFETTI = [
  [58, 330, 24, 0],
  [96, 408, -38, 1],
  [252, 318, 62, 2],
  [222, 268, -14, 0],
  [318, 300, -52, 0],
  [470, 262, 18, 2],
  [512, 330, -30, 0],
  [522, 408, 55, 1],
  [36, 560, 12, 1],
  [92, 604, -8, 0],
  [188, 600, 20, 2],
  [300, 608, -16, 0],
  [418, 602, 9, 1],
  [506, 590, -22, 0],
  [524, 540, 34, 2],
] as const;

/** The winner's sled with its bag, as the game's result screen shows it. */
async function winnerSled({ seat, tokens }: ResultRow) {
  const [sled, front, ...balls] = await Promise.all([
    loadSled(seat),
    loadBagFront(),
    ...tokens.map(loadOrnament),
  ]);
  const at = (x: number, y: number) => ({
    left: STAND.left + x * SCALE,
    top: STAND.top + y * SCALE,
  });
  const foils = [HATS[seat]!, GOLD, BERRY];
  return (
    <>
      {CONFETTI.map(([x, y, turn, foil]) => (
        <div
          key={`${x}-${y}`}
          style={{
            display: "flex",
            position: "absolute",
            left: x,
            top: y,
            width: 12,
            // Pieces that lie on the snow are seen from the side.
            height: y > 520 ? 4 : 7,
            background: turn > 0 ? foils[foil]!.face : foils[foil]!.back,
            transform: `rotate(${turn}deg)`,
          }}
        />
      ))}
      <Picture src={sled} {...at(0, 0)} width={STAND.width} height={SLED.height * SCALE} />
      {balls.map((ball, index) => {
        const { left, top } = at(RESTING[index]!.x, RESTING[index]!.y);
        return (
          <Picture
            key={index}
            src={ball}
            left={left - BALL.width / 2}
            top={top - BALL.height * BALL.centre}
            width={BALL.width}
            height={BALL.height}
          />
        );
      })}
      <Picture
        src={front}
        {...at(SLED.front.x, SLED.front.y)}
        width={SLED.front.width * SCALE}
        height={SLED.front.height * SCALE}
      />
    </>
  );
}

interface PictureProps {
  src: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

function Picture({ src, left, top, width, height }: PictureProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer.
    <img
      alt=""
      src={src}
      width={width}
      height={height}
      style={{ position: "absolute", left, top }}
    />
  );
}

async function standing({ seat, name, tokens, captain, score, prize }: ResultRow, place: number) {
  const [face, ...ornaments] = await Promise.all([loadFace(seat), ...tokens.map(loadOrnament)]);
  return (
    <div
      key={seat}
      style={{
        display: "flex",
        alignItems: "center",
        height: ROW_HEIGHT,
        padding: "0 16px",
        borderRadius: 18,
        fontSize: 26,
        background: place === 0 ? RAISED : "transparent",
      }}
    >
      <div style={{ display: "flex", width: 26, fontSize: 23, color: OG.mute }}>
        {String(place + 1)}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer. */}
      <img alt="" src={face} width={48} height={48} />
      {/* A block, because only blocks shorten a name that is too wide. */}
      <div
        style={{
          display: "block",
          flex: 1,
          marginLeft: 12,
          fontSize: 24.5,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {name}
      </div>
      {ornaments.map((ornament, index) => (
        <div key={index} style={{ display: "flex", position: "relative", marginLeft: 5 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer. */}
          <img alt="" src={ornament} width={44} height={52} />
          {captain === index && (
            <div
              style={{
                display: "flex",
                position: "absolute",
                right: -5,
                bottom: -3,
                padding: "1px 6px",
                borderRadius: 11,
                fontSize: 15,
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
          width: 102,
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
          width: 72,
          fontWeight: 800,
          color: OG.gold,
        }}
      >
        {prize ?? ""}
      </div>
    </div>
  );
}

/** The result of a room: the winner on the snow at sunrise, and all six places. */
export async function resultCard({ note, rows }: Result) {
  const winner = rows[0]!;
  const [sled, ...standings] = await Promise.all([winnerSled(winner), ...rows.map(standing)]);
  return shareCard(
    "dawn",
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, ...OG_SIZE }}>
      {sled}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 60,
          top: 108,
          color: OG.ink,
          fontWeight: 800,
        }}
      >
        <div style={{ display: "flex", fontSize: 46, lineHeight: 1.1 }}>{winner.name}</div>
        <div style={{ display: "flex", fontSize: 84, lineHeight: 1 }}>{`wins ${winner.prize}`}</div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          ...BOARD,
          padding: 12,
          borderRadius: 28,
          background: OG.board,
          boxShadow: "0 24px 50px rgba(3, 10, 20, 0.35)",
        }}
      >
        <div style={{ display: "flex", padding: "6px 16px 10px", fontSize: 23, color: OG.mute }}>
          {note}
        </div>
        {standings}
      </div>
    </div>,
    { final: true },
  );
}
