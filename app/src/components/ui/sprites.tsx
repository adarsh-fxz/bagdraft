import type { CSSProperties } from "react";

const COLUMNS = 6;

/** Sizes are in Tailwind spacing steps, so they scale with the scene they sit in. */
const steps = (size: number) => `calc(var(--spacing) * ${size})`;

interface OrnamentProps {
  /** Catalog index of the token. */
  token: number;
  size: number;
  className?: string;
}

/** A token's glass ornament, from the same sheet the canvas draws. */
export function Ornament({ token, size, className = "" }: OrnamentProps) {
  const style = {
    "--size": steps(size),
    "--col": token % COLUMNS,
    "--row": Math.floor(token / COLUMNS),
  } as CSSProperties;
  return <i aria-hidden className={`ornament ${className}`} style={style} />;
}

interface FaceProps {
  seat: number;
  size: number;
  className?: string;
}

/** The driver of a seat's sled. */
export function Face({ seat, size, className = "" }: FaceProps) {
  const style = { "--col": seat, width: steps(size), height: steps(size) } as CSSProperties;
  return <i aria-hidden className={`face ${className}`} style={style} />;
}
