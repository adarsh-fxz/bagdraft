"use client";

import { useEffect, useState } from "react";

import { type Listing, fetchRecentRooms } from "@/lib/recent-rooms";

const POLL_MS = 4_000;

/** The newest rooms, kept fresh while the page is visible. */
export function useRecentRooms() {
  const [rooms, setRooms] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const next = await fetchRecentRooms();
        if (cancelled) return;
        setRooms(next);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return { rooms, failed };
}
