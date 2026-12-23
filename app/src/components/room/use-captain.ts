"use client";

import { useCallback, useState } from "react";

import { useAction } from "@/hooks/use-action";
import { useSealedCaptain } from "@/hooks/use-sealed-captain";
import { client } from "@/lib/chain";
import { PlayerError } from "@/lib/errors";
import type { Game } from "@/lib/game";
import { send } from "@/lib/rollup";
import { type Player, actingAs, sessionLive } from "@/lib/wallet";

export interface Captain {
  /** Pack slot of the wrapped token, or null. */
  slot: number | null;
  /** Pack slot being wrapped right now. */
  wrapping: number | null;
  error: string | null;
  wrap: (slot: number) => void;
}

/**
 * The viewer's captain. The choice goes to an account that the rollup shows to nobody
 * until the race starts. The program captains the first pick of whoever does not choose.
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

  return { slot, wrapping, error, wrap };
}
