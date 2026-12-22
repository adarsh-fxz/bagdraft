"use client";

import { useEffect, useState } from "react";

import { type Days, fetchDays } from "@/lib/market";

export interface DayPrices {
  days: Days | null;
  /** Neither the server nor this browser could reach the price source. */
  failed: boolean;
}

/** The past day of every token: from the server if it had it, else fetched from here. */
export function useDays(fromServer: Promise<Days | null>): DayPrices {
  const [state, setState] = useState<DayPrices>({ days: null, failed: false });
  useEffect(() => {
    let cancelled = false;
    // A promise streamed from the server is a bare thenable, which cannot be chained.
    Promise.resolve(fromServer)
      .then((days) => days ?? fetchDays())
      .then((days) => !cancelled && setState({ days, failed: false }))
      .catch(() => !cancelled && setState({ days: null, failed: true }));
    return () => {
      cancelled = true;
    };
  }, [fromServer]);
  return state;
}
