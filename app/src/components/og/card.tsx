import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";

/** The theme's colours for share images, which cannot read the app's CSS variables. */
export const OG = {
  board: "#0e1c2e",
  line: "#25384f",
  chalk: "#f4f7fa",
  mute: "#aebece",
  ink: "#0b1622",
  gold: "#ffc46b",
  gain: "#4ade94",
  loss: "#ff7a7a",
} as const;

export const OG_SIZE = { width: 1200, height: 630 };

const FACE_SHEET = { file: "faces.png", columns: 6, width: 96, height: 96, rows: 1 };
const ORNAMENT_SHEET = { file: "ornaments.png", columns: 6, width: 84, height: 100.17, rows: 6 };

const asset = (file: string) => readFile(join(process.cwd(), "assets/share", file));

async function dataUrl(file: string): Promise<string> {
  const type = file.endsWith(".png") ? "png" : "jpeg";
  return `data:image/${type};base64,${(await asset(file)).toString("base64")}`;
}

/** The two sprite sheets, for cards that show players and tokens. */
export async function loadSheets() {
  const [faces, ornaments] = await Promise.all([
    dataUrl(FACE_SHEET.file),
    dataUrl(ORNAMENT_SHEET.file),
  ]);
  return { faces, ornaments };
}

interface SpriteProps {
  source: string;
  index: number;
  /** Width on the card in pixels. */
  size: number;
}

function sprite(sheet: typeof FACE_SHEET, { source, index, size }: SpriteProps) {
  const scale = size / sheet.width;
  const height = sheet.height * scale;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height, overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer. */}
      <img
        alt=""
        src={source}
        width={size * sheet.columns}
        height={height * sheet.rows}
        style={{
          position: "absolute",
          left: -(index % sheet.columns) * size,
          top: -Math.floor(index / sheet.columns) * height,
        }}
      />
    </div>
  );
}

export const OgFace = (props: SpriteProps) => sprite(FACE_SHEET, props);
export const OgOrnament = (props: SpriteProps) => sprite(ORNAMENT_SHEET, props);

/** A share image: a scene from the game, the wordmark and the content on top. */
export async function shareCard(scene: "title" | "dawn", content: ReactNode) {
  const [background, display, text] = await Promise.all([
    dataUrl(`${scene}.jpg`),
    asset("mona-display.ttf"),
    asset("mona-text.ttf"),
  ]);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        color: OG.chalk,
        padding: "48px 60px",
        fontFamily: "Mona",
        fontWeight: 600,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the image renderer. */}
      <img
        alt=""
        src={background}
        width={OG_SIZE.width}
        height={OG_SIZE.height}
        style={{ position: "absolute", left: 0, top: 0 }}
      />
      <div
        style={{
          display: "flex",
          fontSize: 32,
          fontWeight: 800,
          letterSpacing: 1,
          color: scene === "dawn" ? OG.ink : OG.chalk,
        }}
      >
        BAGDRAFT
      </div>
      {content}
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: "Mona", data: display, weight: 800, style: "normal" },
        { name: "Mona", data: text, weight: 600, style: "normal" },
      ],
    },
  );
}
