import { Tier } from "@bagdraft/sdk";

/** Each tier keeps its colour everywhere in the app. */
export const TIER_TEXT: Record<Tier, string> = {
  [Tier.BlueChip]: "text-ice",
  [Tier.Alt]: "text-violet",
  [Tier.Meme]: "text-flare",
};
