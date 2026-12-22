"use client";

import { useEffect, useRef } from "react";

import { chainNow } from "@/lib/clock";

import { RaceMusic } from "./race-music";
import { useSound } from "./store";

/**
 * Plays the carols while `startedAt` (unix seconds) is set. Music keeps going in a
 * background tab, and stops when the race ends or the player turns it off.
 */
export function useRaceMusic(startedAt: number | null): void {
  const context = useSound((state) => state.context);
  const audible = useSound((state) => state.on && state.music);
  const volume = useSound((state) => state.volume);
  const playing = useRef<RaceMusic | null>(null);

  useEffect(() => {
    if (!context || !audible || startedAt === null) return;
    const music = new RaceMusic(context, useSound.getState().volume);
    music.start(chainNow() - startedAt);
    playing.current = music;
    return () => {
      playing.current = null;
      music.stop();
    };
  }, [context, audible, startedAt]);

  useEffect(() => playing.current?.setVolume(volume), [volume]);
}
