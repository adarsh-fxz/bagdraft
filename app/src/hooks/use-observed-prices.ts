"use client";

import { useEffect, useState } from "react";

/** One and a half minutes at one price a second: longer than any draft turn. */
const MAX_POINTS = 90;

/** Keeps the recent values of each live price while `active`. */
export function useObservedPrices(
  prices: readonly (number | null)[],
  active: boolean,
): readonly (readonly number[])[] {
  const [observed, setObserved] = useState<readonly (readonly number[])[]>([]);
  useEffect(() => {
    if (!active) return;
    setObserved((previous) =>
      prices.map((price, index) => {
        const seen = previous[index] ?? [];
        return price === null ? seen : [...seen.slice(1 - MAX_POINTS), price];
      }),
    );
  }, [prices, active]);
  return observed;
}
