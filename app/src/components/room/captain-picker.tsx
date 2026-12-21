"use client";

import { type RoomSnapshot, catalogToken, seatOf, seatSlots } from "@bagdraft/sdk";
import { useState } from "react";

import { useSealedCaptain } from "@/hooks/use-sealed-captain";
import { client } from "@/lib/chain";
import { send } from "@/lib/rollup";
import { TIER_STYLE } from "@/lib/tiers";
import { type Player, actingAs, sessionLive } from "@/lib/wallet";

interface CaptainPickerProps {
  room: RoomSnapshot;
  player: Player | null;
}

/**
 * Lets a seated player seal one of their picks as captain. Its return counts twice.
 * The choice lives in an account the TEE rollup will not show to anyone, so the room
 * learns every captain only at the final bell.
 */
export function CaptainPicker({ room, player }: CaptainPickerProps) {
  const me = player?.authority ?? null;
  const seat = me ? seatOf(room.account, me) : null;
  const { slot: sealed, remember } = useSealedCaptain(room.id, me);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (seat === null || !player) return null;
  const mine = seatSlots(room.account, seat);

  const seal = async (slot: number) => {
    if (!sessionLive(player)) {
      setError("Your wallet session ended. Renew it at the top of the page to seal a captain.");
      return;
    }
    setPending(slot);
    setError(null);
    try {
      const instruction = await client.sealCaptainIx({
        ...actingAs(player),
        roomId: room.id,
        slot,
      });
      await send("er", [instruction], player.signer);
      remember(slot);
    } catch {
      setError("Sealing failed. Try again before the opening bell.");
    } finally {
      setPending(null);
    }
  };

  return (
    <section aria-label="Your captain" className="border-l-4 border-gold bg-board px-5 py-4">
      <h2 className="font-display text-2xl font-extrabold">Seal a captain</h2>
      <p className="mt-1 max-w-2xl text-sm text-mute">
        Your captain&apos;s move counts twice. It is sealed on a private rollup, so nobody can see
        it until the final bell, not even us.
      </p>
      {mine.length === 0 ? (
        <p className="mt-3 text-sm text-mute">Make your first pick to choose a captain.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {mine.map((slot) => {
            const token = catalogToken(room.account.pack[slot]!);
            const isCaptain = sealed === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => seal(slot)}
                disabled={pending !== null || isCaptain}
                aria-pressed={isCaptain}
                className={`rounded-sm border-l-4 px-4 py-2 text-left ${TIER_STYLE[token.tier].border} ${
                  isCaptain ? "bg-gold text-navy" : "bg-board-raised hover:bg-line"
                }`}
              >
                <span className="font-display text-2xl font-extrabold">{token.symbol}</span>
                <span className="ml-2 text-sm">
                  {pending === slot ? "Sealing…" : isCaptain ? "Captain, sealed" : "Make captain"}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-loss">{error}</p>}
    </section>
  );
}
