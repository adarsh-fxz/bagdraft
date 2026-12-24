"use client";

import { type RoomSnapshot, catalogToken, payouts, toBigInt } from "@bagdraft/sdk";

import Link from "next/link";
import { useCallback, useState } from "react";

import { Button, buttonStyle } from "@/components/ui/button";
import { Face, Ornament } from "@/components/ui/sprites";
import { useCardAhead } from "@/hooks/use-card-ahead";
import { explorerAccount } from "@/lib/chain";
import { ordinal, pct, trend, usd } from "@/lib/format";
import { type Game, finalRanking } from "@/lib/game";
import { shareText } from "@/lib/share";

import { ShareDialog } from "./share-dialog";

interface ResultScreenProps {
  room: RoomSnapshot;
  game: Game;
  pack: readonly number[];
}

const hex = (bytes: readonly number[]) =>
  bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** The winner, everyone's unwrapped captain, and what each place was paid. */
export function ResultScreen({ room, game, pack }: ResultScreenProps) {
  const { account } = room;
  const [sharing, setSharing] = useState(false);
  const stopSharing = useCallback(() => setSharing(false), []);
  const split = payouts(account);
  const order = finalRanking(account);
  const winner = game.seats[order[0]!]!;
  const prizes = [usd(split.winner), usd(split.runnerUp)];
  const settled = game.state === "settled";

  // Before the payout the server may still see a room that is racing.
  useCardAhead(game.id, settled);

  return (
    <section className="absolute top-27 right-10 mr-(--reach) w-145 rounded-2xl bg-board p-8 pb-6 shadow-panel transition duration-500 ease-out starting:translate-y-10 starting:opacity-0 portrait:inset-x-3 portrait:top-115 portrait:w-auto portrait:p-4 portrait:pb-3">
      {/* A phone has room for one line, so there a long name is cut short. */}
      <h1 className="font-display text-5xl font-extrabold wrap-break-word portrait:flex portrait:text-2xl">
        <span className="portrait:truncate">{winner.name}</span>
        <span className="portrait:whitespace-pre">
          {` ${winner.mine ? "win" : "wins"} ${prizes[0]}`}
        </span>
      </h1>
      <p className="mt-2.5 mb-4 text-lg text-mute portrait:mt-1 portrait:mb-2 portrait:text-sm">
        {game.me !== null && !winner.mine && `You came ${ordinal(order.indexOf(game.me) + 1)}. `}
        Captains count double.
      </p>

      <ol>
        {order.map((index, place) => {
          const seat = game.seats[index]!;
          const score = Number(toBigInt(account.scores[index]!));
          return (
            <li
              key={index}
              className={`flex h-15 items-center gap-3.5 border-t border-line text-lg font-semibold portrait:h-8.5 portrait:gap-1.75 portrait:text-sm ${
                seat.mine ? "text-gold" : ""
              }`}
            >
              <span className="tabular w-4.5 text-mute portrait:w-2.5">{place + 1}</span>
              <Face seat={index} size={10} className="portrait:size-6.5!" />
              <span className="truncate">{seat.name}</span>
              <ul className="ml-auto flex shrink-0 items-center gap-1.5 portrait:gap-0.5">
                {seat.slots.map((slot) => {
                  const captain = slot === seat.captain;
                  const { symbol } = catalogToken(pack[slot]!);
                  return (
                    <li key={slot} title={symbol} className="relative">
                      <span className="sr-only">
                        {symbol}
                        {captain && ", captain"}
                      </span>
                      <Ornament
                        token={pack[slot]!}
                        size={8.5}
                        className="portrait:[--size:calc(var(--spacing)*5.75)]!"
                      />
                      {captain && (
                        <span
                          aria-hidden
                          className="absolute -right-1 -bottom-0.5 rounded-full bg-gold px-1.25 text-[max(9px,calc(var(--u)*1.15))] leading-normal font-extrabold text-ink portrait:px-0.75 portrait:text-[8px]"
                        >
                          ×2
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <span
                className={`tabular w-21 shrink-0 text-right font-bold portrait:w-14 ${trend(score)}`}
              >
                {pct(score)}
              </span>
              <span className="tabular w-12 shrink-0 text-right font-extrabold text-gold portrait:w-7.5">
                {prizes[place] ?? ""}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 flex gap-3 portrait:mt-2 portrait:gap-2">
        <Link
          href="/"
          className={`${buttonStyle()} portrait:h-11.5 portrait:flex-1 portrait:px-2 portrait:text-base`}
        >
          Go back
        </Link>
        <Button
          variant="raised"
          onClick={() => setSharing(true)}
          className="portrait:h-11.5 portrait:flex-1 portrait:px-2 portrait:text-base"
        >
          Share result
        </Button>
      </div>

      <p aria-live="polite" className="mt-4 text-sm text-mute portrait:mt-2 portrait:text-xs">
        {settled ? "Paid out on Solana." : "Paying out on Solana…"}{" "}
        <span className="portrait:hidden">
          Random deal{" "}
          <span className="tabular text-chalk">{hex(account.randomness).slice(0, 12)}…</span>{" "}
        </span>
        <a
          href={explorerAccount(room.address)}
          target="_blank"
          rel="noreferrer"
          className="text-chalk underline underline-offset-4"
        >
          Check this room
        </a>
      </p>

      {sharing && (
        <ShareDialog
          title="Share this result"
          main="post"
          roomId={game.id}
          text={shareText(game, order)}
          alt="The final standings of this room"
          ready={settled}
          onClose={stopSharing}
        />
      )}
    </section>
  );
}
