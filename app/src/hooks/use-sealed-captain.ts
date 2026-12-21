"use client";

import type { PublicKey } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";

/**
 * The captain this browser sealed for a room. The seals account is unreadable on the
 * TEE, even to its owner, so the player's own choice is remembered locally.
 */
export function useSealedCaptain(roomId: bigint, player: PublicKey | null) {
  const key = player ? `bagdraft.captain.${roomId}.${player.toBase58()}` : null;
  const [slot, setSlot] = useState<number | null>(null);

  useEffect(() => {
    if (!key) return;
    const stored = window.localStorage.getItem(key);
    setSlot(stored === null ? null : Number(stored));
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
