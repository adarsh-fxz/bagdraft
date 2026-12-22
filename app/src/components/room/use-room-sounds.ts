"use client";

import { useEffect, useRef } from "react";

import { playEffect } from "@/audio/effects";
import { chainNow } from "@/lib/clock";
import type { Game } from "@/lib/game";

const HURRY_SECONDS = 3;

/** Plays the sounds of a room: the deal, each pick, the last seconds of a turn, the bells. */
export function useRoomSounds(game: Game | null): void {
  const previous = useRef<Game | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = game;
    if (!before || !game) return;
    if (game.pack && !before.pack) playEffect("deal");
    const pick = game.picks.at(-1);
    if (pick && game.picks.length > before.picks.length) {
      playEffect(pick.seat === game.me ? "myPick" : "rivalPick");
    }
    if (game.state !== before.state && (game.state === "live" || game.state === "ended")) {
      playEffect("bell");
    }
  }, [game]);

  const myTurnEnds =
    game && game.onClock !== null && game.onClock === game.me
      ? game.turnStartedAt + game.allowance
      : null;

  useEffect(() => {
    if (myTurnEnds === null) return;
    const timers = Array.from({ length: HURRY_SECONDS }, (_, index) =>
      setTimeout(() => playEffect("hurry"), (myTurnEnds - index - 1 - chainNow()) * 1_000),
    );
    return () => timers.forEach(clearTimeout);
  }, [myTurnEnds]);
}
