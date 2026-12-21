"use client";

import {
  CAPTAIN_LOCK_SECONDS,
  PACK_PER_TIER,
  PACK_SIZE,
  type RoomSnapshot,
  TIER_LABEL,
  Tier,
  catalogToken,
  displayPrice,
  isBot,
  seatForPick,
  seatOf,
  seatOnClock,
  toBigInt,
} from "@bagdraft/sdk";
import { useState } from "react";

import { useNow } from "@/hooks/use-now";
import { usePrices } from "@/hooks/use-prices";
import { client } from "@/lib/chain";
import { price } from "@/lib/format";
import { send } from "@/lib/rollup";
import { TIER_STYLE } from "@/lib/tiers";
import { type Player, actingAs, sessionLive } from "@/lib/wallet";

import { BigBoard } from "./big-board";
import { CaptainPicker } from "./captain-picker";
import { seatLabel } from "./seats";

interface DraftPhaseProps {
  room: RoomSnapshot;
  player: Player | null;
}

export function DraftPhase({ room, player }: DraftPhaseProps) {
  const { account } = room;
  const me = player?.authority ?? null;
  const now = useNow();
  const prices = usePrices(account.pack);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mySeat = me ? seatOf(account, me) : null;
  const onClock = seatOnClock(account);
  const myTurn = onClock !== null && onClock === mySeat;
  const allowance =
    onClock !== null && isBot(account, onClock) ? account.botPickSeconds : account.pickSeconds;
  const turnStartedAt = Number(toBigInt(account.turnStartedAt));
  const remaining = allowance - (now - turnStartedAt);
  const draftDone = account.pickNo >= PACK_SIZE;

  const drafterOf = (slot: number): number | null => {
    const pick = account.picks.indexOf(slot);
    return pick === -1 ? null : seatForPick(account.order, pick);
  };

  const pick = async (slot: number) => {
    if (!player || !myTurn) return;
    if (!sessionLive(player)) {
      setError("Your wallet session ended. Renew it at the top of the page to keep picking.");
      return;
    }
    setPending(slot);
    setError(null);
    try {
      const instruction = await client.pickIx({ ...actingAs(player), roomId: room.id, slot });
      await send("er", [instruction], player.signer);
    } catch {
      setError("That pick did not land. Pick again before the clock runs out.");
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="flex flex-col gap-10">
      <section
        aria-live="polite"
        className={`flex items-center gap-6 rounded-sm border-l-8 px-6 py-5 ${
          myTurn ? "border-gold bg-board-raised" : "border-line bg-board"
        }`}
      >
        {draftDone ? (
          <>
            <div>
              <p className="text-sm text-mute">Draft complete</p>
              <p className="font-display text-5xl font-black">Last call for captains</p>
            </div>
            <div className="ml-auto text-right">
              <p className="tabular font-display text-6xl font-black">
                {Math.max(0, Math.ceil(CAPTAIN_LOCK_SECONDS - (now - turnStartedAt)))}
              </p>
              <p className="text-sm text-mute">seconds to the opening bell</p>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="text-sm text-mute">
                Pick {account.pickNo + 1} of {PACK_SIZE}, on the clock
              </p>
              <p className={`font-display text-5xl font-black ${myTurn ? "text-gold" : ""}`}>
                {myTurn
                  ? "You. Pick a token."
                  : onClock !== null
                    ? seatLabel(account, onClock, me)
                    : ""}
              </p>
            </div>
            <div className="ml-auto text-right">
              <p className="tabular font-display text-6xl font-black">
                {Math.max(0, Math.ceil(remaining))}
              </p>
              <p className="text-sm text-mute">
                {myTurn ? "seconds, then we pick for you" : "seconds left"}
              </p>
            </div>
          </>
        )}
      </section>
      {error && <p className="text-loss">{error}</p>}

      <CaptainPicker room={room} player={player} />

      <section aria-label="The pack">
        <h2 className="font-display text-3xl font-extrabold">The pack</h2>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          {[Tier.BlueChip, Tier.Alt, Tier.Meme].map((tier) => (
            <div key={tier}>
              <h3 className={`mb-2 font-display text-xl font-extrabold ${TIER_STYLE[tier].text}`}>
                {TIER_LABEL[tier]}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {Array.from({ length: PACK_PER_TIER }, (_, index) => {
                  const slot = tier * PACK_PER_TIER + index;
                  const token = catalogToken(account.pack[slot]!);
                  const drafter = drafterOf(slot);
                  const raw = prices[slot];
                  return (
                    <li key={slot}>
                      <button
                        type="button"
                        onClick={() => pick(slot)}
                        disabled={!myTurn || drafter !== null || pending !== null}
                        className={`flex w-full items-center gap-3 rounded-sm border-l-4 px-3 py-2 text-left ${
                          TIER_STYLE[tier].border
                        } ${
                          drafter !== null
                            ? "bg-transparent opacity-40"
                            : myTurn
                              ? "bg-board-raised hover:bg-line"
                              : "bg-board"
                        } ${pending === slot ? "outline outline-2 outline-gold" : ""}`}
                      >
                        <span className="font-display text-2xl font-extrabold">{token.symbol}</span>
                        <span className="text-sm text-mute">{token.name}</span>
                        <span className="tabular ml-auto text-sm">
                          {drafter !== null
                            ? seatLabel(account, drafter, me)
                            : raw != null
                              ? price(displayPrice(raw, token.exponent))
                              : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Draft board">
        <h2 className="mb-4 font-display text-3xl font-extrabold">The board</h2>
        <BigBoard room={account} me={me} />
      </section>
    </div>
  );
}
