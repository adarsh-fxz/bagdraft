/** Both sides of a piece of foil confetti. */
export interface Foil {
  face: string;
  back: string;
}

/** Foil in the colour of each seat's hat. */
export const HATS: readonly Foil[] = [
  { face: "#3f86c9", back: "#28588a" },
  { face: "#2f9a58", back: "#1d6539" },
  { face: "#e03a4c", back: "#97212f" },
  { face: "#7c58b8", back: "#523a7d" },
  { face: "#eeb03a", back: "#a87520" },
  { face: "#ea7f9d", back: "#a9506b" },
];
export const GOLD: Foil = { face: "#ffcf7d", back: "#b57f2c" };
export const BERRY: Foil = { face: "#d7263d", back: "#8f1828" };
