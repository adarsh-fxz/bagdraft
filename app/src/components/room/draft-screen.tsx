"use client";

import {
  PACK_PER_TIER,
  PACK_SIZE,
  type RoomSnapshot,
  TIER_LABEL,
  Tier,
  catalogToken,
  displayPrice,
} from "@bagdraft/sdk";
import { type PointerEvent, useMemo, useRef } from "react";

import { Countdown, CountdownBar, Headline } from "@/components/game/headline";
import { at } from "@/components/game/stage-position";
import { Face } from "@/components/ui/sprites";
import { useAction } from "@/hooks/use-action";
import type { DayPrices } from "@/hooks/use-days";
import { useOrientation } from "@/hooks/use-orientation";
import { useObservedPrices } from "@/hooks/use-observed-prices";
import { client } from "@/lib/chain";
import { PlayerError } from "@/lib/errors";
import { type Game, type PendingPick, upcomingSeats } from "@/lib/game";
import { priceLine } from "@/lib/price-line";
import { send } from "@/lib/rollup";
import { TIER_TEXT } from "@/lib/tiers";
import { type Player, actingAs, sessionLive } from "@/lib/wallet";
import { HANGERS } from "@/scene/layout";

import { TokenCard } from "./token-card";

const QUEUE_LENGTH = 6;

/** Signs beside the first row of each tier. */
const SIGNS = [
  { tier: Tier.BlueChip, x: 51.5, y: 27.5 },
  { tier: Tier.Alt, x: 44, y: 47.5 },
  { tier: Tier.Meme, x: 40.5, y: 61 },
];

interface DraftScreenProps {
  room: RoomSnapshot;
  game: Game;
  pack: readonly number[];
  player: Player | null;
  prices: readonly (bigint | null)[];
  days: DayPrices;
  focus: number | null;
  onFocus: (slot: number) => void;
  /** Shows the player's pick before the chain has recorded it, or takes it back. */
  onPending: (pick: PendingPick | null) => void;
}

/** The tree: whoever is on the clock takes one ornament. */
export function DraftScreen(props: DraftScreenProps) {
  const { room, game, pack, player, prices, days, focus, onFocus, onPending } = props;
  const { onClock, me } = game;
  const { busy, error, run } = useAction<"pick">();
  const myTurn = onClock !== null && onClock === me;
  const pickNo = game.picks.length;

  const dollars = useMemo(
    () =>
      pack.map((token, slot) => {
        const raw = prices[slot];
        return raw == null ? null : displayPrice(raw, catalogToken(token).exponent);
      }),
    [pack, prices],
  );
  const observed = useObservedPrices(dollars, days.failed);
  const line = useMemo(
    () =>
      focus === null
        ? null
        : priceLine(dollars[focus] ?? null, days.days?.[pack[focus]!] ?? null, observed[focus]),
    [focus, dollars, days, pack, observed],
  );

  const pick = (slot: number) => {
    if (!player || !myTurn) return;
    void run(
      "pick",
      async () => {
        if (!sessionLive(player)) {
          throw new PlayerError("Your wallet session ended. Renew it at the top to keep picking.");
        }
        onPending({ slot, pickNo });
        try {
          const instruction = await client.pickIx({ ...actingAs(player), roomId: room.id, slot });
          await send("er", [instruction], player.signer);
        } catch (cause) {
          onPending(null);
          throw cause;
        }
      },
      "That pick did not land. Pick again before the clock runs out.",
    );
  };

  const queue = upcomingSeats(room.account, QUEUE_LENGTH);
  const turnsAway = me === null ? -1 : queue.indexOf(me);
  const symbol = focus === null ? "" : catalogToken(pack[focus]!).symbol;
  const label = (() => {
    if (myTurn) return busy ? "Drafting…" : `Draft ${symbol}`;
    if (me === null) return "You are watching";
    if (turnsAway === 1) return "You’re next";
    if (turnsAway > 1) return `You pick in ${turnsAway}`;
    return game.seats[me]!.slots.length === 3 ? "Your bag is full" : "Wait for your turn";
  })();

  const deadline = game.turnStartedAt + game.allowance;

  return (
    <>
      <p className="absolute top-5.75 left-52.5 mt-(--lift) ml-(--reach) h-11 text-sm leading-11! text-[#c5d3e1] portrait:hidden">
        Pick {pickNo + 1} of {PACK_SIZE}
      </p>
      <Headline countdown={myTurn && <Countdown endsAt={deadline} length={game.allowance} />}>
        {myTurn ? "Your pick" : `${onClock === null ? "" : game.seats[onClock]!.name} is picking`}
      </Headline>
      {myTurn && <CountdownBar endsAt={deadline} length={game.allowance} />}

      {SIGNS.map(({ tier, x, y }) => (
        <span
          key={tier}
          style={at(x, y)}
          className={`pointer-events-none! absolute -translate-x-full -translate-y-1/2 rounded-full bg-[#06101a]/82 px-3 py-1 text-sm font-bold portrait:hidden ${TIER_TEXT[tier]}`}
        >
          {TIER_LABEL[tier]}s
        </span>
      ))}

      <Ornaments game={game} pack={pack} focus={focus} onFocus={onFocus} onPick={pick} />

      {focus !== null && line && (
        <TokenCard
          token={pack[focus]!}
          line={line}
          label={label}
          disabled={!myTurn || busy !== null}
          onDraft={() => pick(focus)}
          error={error}
        />
      )}

      <aside className="absolute top-45 right-10 mr-(--reach) w-57.5 rounded-2xl bg-board px-5 pt-4.5 pb-2.5 shadow-panel portrait:hidden">
        <h2 className="mb-2 text-sm font-semibold text-mute">Next to pick</h2>
        <ol>
          {queue.map((seat, index) => (
            <li
              key={pickNo + index}
              className={`flex h-13 items-center gap-3 text-base font-semibold ${
                seat === me ? "text-gold" : ""
              }`}
            >
              <Face seat={seat} size={9} />
              <span className="truncate">{game.seats[seat]!.name}</span>
              {index === 0 && <span className="ml-auto text-sm font-medium text-mute">now</span>}
            </li>
          ))}
        </ol>
      </aside>
    </>
  );
}

interface OrnamentsProps {
  game: Game;
  pack: readonly number[];
  focus: number | null;
  onFocus: (slot: number) => void;
  onPick: (slot: number) => void;
}

/**
 * Buttons over the painted ornaments. A mouse previews on hover and drafts on click; a
 * finger previews on the first tap and drafts on the second.
 */
function Ornaments({ game, pack, focus, onFocus, onPick }: OrnamentsProps) {
  const hangers = HANGERS[useOrientation()];
  const touched = useRef(false);
  const taken = new Set(game.picks.map((pick) => pick.slot));

  const press = (event: PointerEvent) => {
    touched.current = event.pointerType !== "mouse";
  };
  const click = (slot: number) => {
    const preview = touched.current && slot !== focus;
    touched.current = false;
    onFocus(slot);
    if (!preview) onPick(slot);
  };

  return (
    <ul className="contents">
      {pack.map((token, slot) => {
        if (taken.has(slot)) return null;
        const { x, y, r } = hangers[slot]!;
        const { name, symbol } = catalogToken(token);
        return (
          <li key={slot} className="contents">
            <button
              type="button"
              style={at(x, y + r * 0.35)}
              onPointerDown={press}
              onPointerEnter={(event) => event.pointerType === "mouse" && onFocus(slot)}
              onFocus={() => !touched.current && onFocus(slot)}
              onClick={() => click(slot)}
              aria-label={`${name}, ${TIER_LABEL[Math.floor(slot / PACK_PER_TIER) as Tier]}`}
              className="absolute -mt-13.5 -ml-10.5 flex h-27.5 w-21 items-end justify-center rounded-xl text-sm font-bold portrait:-mt-9.75 portrait:-ml-7.5 portrait:h-20.5 portrait:w-15 portrait:text-xs"
            >
              <span
                className={`rounded-full px-2 py-0.5 leading-snug transition-colors portrait:px-1.5 portrait:py-0 ${
                  slot === focus ? "bg-gold text-ink" : "bg-[#06101a]/78"
                }`}
              >
                {symbol}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
