import { Tier } from "@bagdraft/sdk";

/** Text and border color per tier. Each tier keeps its color everywhere in the app. */
export const TIER_STYLE: Record<Tier, { text: string; border: string; bg: string }> = {
  [Tier.BlueChip]: { text: "text-ice", border: "border-ice", bg: "bg-ice" },
  [Tier.Alt]: { text: "text-violet", border: "border-violet", bg: "bg-violet" },
  [Tier.Meme]: { text: "text-flare", border: "border-flare", bg: "bg-flare" },
};
