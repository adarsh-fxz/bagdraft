import { catalogToken } from "@bagdraft/sdk";

import { pct, trend } from "@/lib/format";
import { TIER_STYLE } from "@/lib/tiers";

interface TokenChipProps {
  /** Catalog index. */
  token: number;
  /** Return so far in ppm, shown when the bag is racing. */
  change?: number | null;
  size?: "sm" | "lg";
  /** Marks the bag's captain, whose move counts twice. */
  captain?: boolean;
}

export function TokenChip({ token, change, size = "sm", captain = false }: TokenChipProps) {
  const entry = catalogToken(token);
  const tier = TIER_STYLE[entry.tier];
  return (
    <span
      className={`inline-flex items-baseline gap-2 border-l-4 ${tier.border} pl-2 ${
        size === "lg" ? "text-3xl" : "text-xl"
      }`}
    >
      <span className="font-display font-extrabold tracking-wide">{entry.symbol}</span>
      {captain && (
        <span
          className="rounded-sm bg-gold px-1 font-display text-sm font-black text-navy"
          title="Captain: this move counts twice"
        >
          ×2
        </span>
      )}
      {change != null && (
        <span className={`tabular font-sans text-sm font-medium ${trend(change)}`}>
          {pct(change)}
        </span>
      )}
    </span>
  );
}
