"use client";

import { CAPTAIN_LOCK_SECONDS } from "@bagdraft/sdk";
import { useCallback, useEffect, useRef, useState } from "react";

import { useAction } from "@/hooks/use-action";
import { useSealedCaptain } from "@/hooks/use-sealed-captain";
import { client } from "@/lib/chain";
import { chainNow } from "@/lib/clock";
import { PlayerError } from "@/lib/errors";
import type { Game } from "@/lib/game";
import { send } from "@/lib/rollup";
import { type Player, actingAs, sessionLive } from "@/lib/wallet";

/** An undecided player's first pick is wrapped when this little time is left. */
const DECIDE_FOR_PLAYER_SECONDS = 3;

export interface Captain {
  /** Pack slot of the wrapped token, or null. */
  slot: number | null;
  /** Pack slot being wrapped right now. */
  wrapping: number | null;
  error: string | null;
  wrap: (slot: number) => void;
}

/**
 * The viewer's captain. The choice goes to an account the rollup shows to nobody. A
 * player who does not choose would race without a double, so their first pick is wrapped
 * just before the bell, the same rule the bots follow.
 */
export function useCaptain(game: Game | null, player: Player | null): Captain {
  const roomId = game?.id ?? null;
  const seat = game?.me ?? null;
  const { slot, remember } = useSealedCaptain(roomId, seat === null ? null : player);
  const [wrapping, setWrapping] = useState<number | null>(null);
  const { error, run } = useAction<"wrap">();

  const wrap = useCallback(
    (choice: number) => {
      if (!player || roomId === null) return;
      void run(
        "wrap",
        async () => {
          if (!sessionLive(player)) {
            throw new PlayerError("Your wallet session ended. Renew it at the top to wrap.");
          }
          setWrapping(choice);
          try {
            const instruction = await client.sealCaptainIx({
              ...actingAs(player),
              roomId,
              slot: choice,
            });
            await send("er", [instruction], player.signer);
            remember(choice);
          } finally {
            setWrapping(null);
          }
        },
        "Your captain was not wrapped. Try again before the race.",
      );
    },
    [player, roomId, remember, run],
  );

  const latest = useRef({ slot, wrap });
  useEffect(() => {
    latest.current = { slot, wrap };
  });
  const undecided = game?.draftDone && seat !== null ? game.seats[seat]!.slots[0] : undefined;
  const locksAt = (game?.turnStartedAt ?? 0) + CAPTAIN_LOCK_SECONDS;

  useEffect(() => {
    if (undecided === undefined) return;
    const wait = Math.max(0, locksAt - DECIDE_FOR_PLAYER_SECONDS - chainNow());
    const timer = setTimeout(() => {
      if (latest.current.slot === null) latest.current.wrap(undecided);
    }, wait * 1_000);
    return () => clearTimeout(timer);
  }, [undecided, locksAt]);

  return { slot, wrapping, error, wrap };
}
