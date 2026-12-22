"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { askForPlayer } from "@/lib/ask-player";
import { finishLeftRooms } from "@/lib/finish-rooms";
import { QUICK_MATCH_SECONDS, openRoom } from "@/lib/rooms";
import { useWallet } from "@/lib/wallet";

import { useAction } from "./use-action";

/** Longer than this, and the wait needs an explanation. */
const SLOW_MS = 10_000;

/**
 * Opens a room and goes there, asking the player to connect first if they have not.
 * `opening` stays true until the room page has taken over.
 */
export function useOpenRoom() {
  const router = useRouter();
  const load = useWallet((state) => state.load);
  const { busy, error, run } = useAction<"open">();
  const [leaving, setLeaving] = useState(false);

  useEffect(load, [load]);

  const open = useCallback(
    async (matchSeconds: number, withBots: boolean) => {
      const player = await askForPlayer();
      if (!player) return;
      await run(
        "open",
        async () => {
          const id = await openRoom(matchSeconds, withBots);
          setLeaving(true);
          router.push(`/room/${id}`);
          void finishLeftRooms(player.signer);
        },
        "The room did not open. Try again.",
      );
    },
    [router, run],
  );
  const opening = busy !== null || leaving;

  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!opening) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [opening]);

  const playNow = useCallback(() => open(QUICK_MATCH_SECONDS, true), [open]);

  const notice = slow ? "This is taking longer than usual. Still opening your room." : null;
  return { open, playNow, opening, notice, error };
}
