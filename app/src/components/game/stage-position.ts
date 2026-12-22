import type { CSSProperties } from "react";

/** Places an element at a point of the stage, for parts that must line up with the canvas. */
export const at = (x: number, y: number): CSSProperties => ({
  left: `calc(var(--u) * ${x})`,
  top: `calc(var(--u) * ${y})`,
});
