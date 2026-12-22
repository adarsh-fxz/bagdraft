import { type Orientation, STAGE } from "./layout";
import type { SceneModel } from "./model";
import type { Sprites } from "./sprites";
import type { World } from "./world";

/** The visible window in stage units, and how units map to canvas pixels. */
export interface View {
  orientation: Orientation;
  portrait: boolean;
  /** CSS pixels per stage unit. */
  unit: number;
  /** Canvas pixels per CSS pixel. */
  density: number;
  /** CSS pixel position of the stage origin. */
  originX: number;
  originY: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function createView(
  width: number,
  height: number,
  unit: number,
  density: number,
  orientation: Orientation,
): View {
  const stage = STAGE[orientation];
  const originX = (width - stage.width * unit) / 2;
  const originY = height - stage.height * unit;
  return {
    orientation,
    portrait: orientation === "portrait",
    unit,
    density,
    originX,
    originY,
    left: -originX / unit,
    right: stage.width + originX / unit,
    top: -originY / unit,
    bottom: stage.height,
  };
}

/** Everything a painter reads. Painters never change the world. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  view: View;
  world: World;
  model: SceneModel;
  sprites: Sprites;
  /** Font family of the interface, for text drawn on the canvas. */
  font: string;
}
