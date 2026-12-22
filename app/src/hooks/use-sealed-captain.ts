"use client";

import { useCallback, useEffect, useState } from "react";

import type { Player } from "@/lib/wallet";

/**
 * The captain this browser sealed for a room. The seals account is unreadable on the
 * TEE, even to its owner, so the player's own choice is remembered locally.
 */
export function useSealedCaptain(roomId: bigint | null, player: Player | null) {
  const key =
    player && roomId !== null ? `bagdraft.captain.${roomId}.${player.authority.toBase58()}` : null;
  const [slot, setSlot] = useState<number | null>(null);

  useEffect(() => {
    const stored = key && window.localStorage.getItem(key);
    setSlot(stored ? Number(stored) : null);
  }, [key]);

  const remember = useCallback(
    (value: number) => {
      if (!key) return;
      window.localStorage.setItem(key, String(value));
      setSlot(value);
    },
    [key],
  );

  return { slot, remember };
}
