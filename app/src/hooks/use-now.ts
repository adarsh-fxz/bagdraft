"use client";

import { useEffect, useState } from "react";

import { chainNow } from "@/lib/clock";

/** Current unix time in seconds on the chain's clock, updated every `intervalMs`. */
export function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(chainNow);
  useEffect(() => {
    setNow(chainNow());
    const timer = setInterval(() => setNow(chainNow()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
