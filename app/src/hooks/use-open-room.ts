"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { finishLeftRooms } from "@/lib/finish-rooms";
import { QUICK_MATCH_SECONDS, openRoom } from "@/lib/rooms";
import { useWallet } from "@/lib/wallet";

import { useAction } from "./use-action";

/** Longer than this, and the wait needs an explanation. */
const SLOW_MS = 10_000;

/** Opens a room and goes there. `opening` stays true until the room page has taken over. */
export function useOpenRoom() {
  const router = useRouter();
  const load = useWallet((state) => state.load);
  const { busy, error, run } = useAction<"open">();
  const [leaving, setLeaving] = useState(false);

  useEffect(load, [load]);

  const open = useCallback(
    (matchSeconds: number, withBots: boolean) =>
      run(
        "open",
        async () => {
          const id = await openRoom(matchSeconds, withBots);
          setLeaving(true);
          router.push(`/room/${id}`);
          const { player } = useWallet.getState();
          if (player) finishLeftRooms(player.signer).catch(() => undefined);
        },
        "The room did not open. Try again.",
      ),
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

  const notice = slow ? "Solana is slower than usual. Still opening your room." : null;
  return { open, playNow, opening, notice, error };
}
