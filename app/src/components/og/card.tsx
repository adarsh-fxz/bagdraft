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

const FINAL_CACHE = "public, max-age=0, s-maxage=31536000";

const asset = (file: string) => readFile(join(process.cwd(), "assets/share", file));

async function dataUrl(file: string): Promise<string> {
  const type = file.endsWith(".png") ? "png" : "jpeg";
  return `data:image/${type};base64,${(await asset(file)).toString("base64")}`;
}

/** A player's face by seat, and a token's ornament by its place in the catalog. */
export const loadFace = (seat: number) => dataUrl(`faces/${seat}.png`);
export const loadOrnament = (token: number) => dataUrl(`ornaments/${token}.png`);
/** A seat's sled on its shadow, and the part of the bag that covers what lies in it. */
export const loadSled = (seat: number) => dataUrl(`sleds/${seat}.png`);
export const loadBagFront = () => dataUrl("sleds/front.png");

/** Darkens the side of the night scene that carries the words, as the landing page does. */
const NIGHT_SHADE =
  "linear-gradient(90deg, rgba(7, 20, 42, 0.92) 0%, rgba(7, 20, 42, 0.78) 34%, rgba(7, 20, 42, 0) 62%)";

interface ShareCardOptions {
  /** For a picture that can never change: the site's edge keeps it until the next deploy. */
  final?: boolean;
}

/** A share image: a scene from the game, the wordmark and the content on top. */
export async function shareCard(
  scene: "title" | "dawn",
  content: ReactNode,
  { final = false }: ShareCardOptions = {},
) {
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
      {scene === "title" && (
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: 0,
            top: 0,
            ...OG_SIZE,
            backgroundImage: NIGHT_SHADE,
          }}
        />
      )}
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
      headers: final ? { "Cache-Control": FINAL_CACHE } : undefined,
      fonts: [
        { name: "Mona", data: display, weight: 800, style: "normal" },
        { name: "Mona", data: text, weight: 600, style: "normal" },
      ],
    },
  );
}
