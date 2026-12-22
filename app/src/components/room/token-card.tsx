import { TIER_LABEL, catalogToken } from "@bagdraft/sdk";

import { Button } from "@/components/ui/button";
import { Ornament } from "@/components/ui/sprites";
import { pct, price as formatPrice, trend } from "@/lib/format";
import type { PriceLine } from "@/lib/price-line";
import { TIER_TEXT } from "@/lib/tiers";

import { DayChart } from "./day-chart";

interface TokenCardProps {
  token: number;
  line: PriceLine;
  label: string;
  disabled: boolean;
  onDraft: () => void;
  error: string | null;
}

/** The token the player is looking at: its last day, its live price and the draft button. */
export function TokenCard({ token, line, label, disabled, onDraft, error }: TokenCardProps) {
  const entry = catalogToken(token);
  const { live, change, points, since } = line;

  return (
    <section className="absolute top-45 left-10 ml-(--reach) w-75 rounded-2xl bg-board p-5.5 shadow-panel portrait:inset-x-3 portrait:top-147 portrait:grid portrait:w-auto portrait:grid-cols-[1fr_auto] portrait:items-center portrait:gap-x-2.5 portrait:p-2.5 portrait:pl-3">
      <div className="flex items-center gap-3.5 portrait:gap-2.5">
        <Ornament
          token={token}
          size={16}
          className="portrait:[--size:calc(var(--spacing)*10.5)]!"
        />
        <div>
          <h2 className="font-display text-3xl font-extrabold portrait:text-xl">{entry.name}</h2>
          <p className={`mt-1 text-sm portrait:mt-0 ${TIER_TEXT[entry.tier]}`}>
            {TIER_LABEL[entry.tier]}
          </p>
        </div>
      </div>
      <p className="tabular mt-4 flex items-baseline justify-between portrait:mt-0 portrait:block portrait:text-right">
        <span className="text-2xl font-bold portrait:block portrait:text-base">
          {live === null ? "…" : formatPrice(live)}
        </span>
        <span className={`text-lg font-bold portrait:text-sm ${trend(change ?? 0)}`}>
          {change === null ? "" : pct(change)}
        </span>
      </p>
      <div className="portrait:hidden">
        <DayChart prices={points} rising={(change ?? 0) >= 0} since={since} />
      </div>
      <Button
        onClick={onDraft}
        disabled={disabled}
        className="mt-4 w-full portrait:col-span-2 portrait:mt-1.5 portrait:h-11 portrait:text-base"
      >
        {label}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-loss portrait:col-span-2 portrait:mt-1.5">
          {error}
        </p>
      )}
    </section>
  );
}
