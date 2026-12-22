"use client";

import { useEffect, useState } from "react";

/** Follows `active`, but turns on only after it has held for `delayMs`. */
export function useDelayed(active: boolean, delayMs: number): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!active) {
      setOn(false);
      return;
    }
    const timer = setTimeout(() => setOn(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs]);
  return active && on;
}
