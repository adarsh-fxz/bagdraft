"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { finishLeftRooms } from "@/lib/finish-rooms";
import { QUICK_MATCH_SECONDS, openRoom } from "@/lib/rooms";
import { useWallet } from "@/lib/wallet";

import { useAction } from "./use-action";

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
  const playNow = useCallback(() => open(QUICK_MATCH_SECONDS, true), [open]);

  return { open, playNow, opening: busy !== null || leaving, error };
}
