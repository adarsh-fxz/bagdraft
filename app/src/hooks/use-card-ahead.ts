"use client";

import { useEffect } from "react";

import { cardPath } from "@/lib/share";

/** Has the server draw a room's picture once it is `ready`, so that its preview opens at once. */
export function useCardAhead(roomId: bigint, ready: boolean): void {
  useEffect(() => {
    if (ready) new Image().src = cardPath(roomId);
  }, [roomId, ready]);
}
