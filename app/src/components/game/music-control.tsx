"use client";

import { useEffect, useState } from "react";

import { carolAt } from "@/audio/carols";
import { useSound } from "@/audio/store";
import { MusicIcon } from "@/components/ui/icons";
import { chainNow } from "@/lib/clock";

import { ROUND_BUTTON } from "./top-bar";

/** The carol playing at this moment of a race that began at `startedAt`. */
function useCarol(startedAt: number): string {
  const [title, setTitle] = useState(() => carolAt(Math.max(0, chainNow() - startedAt)));
  useEffect(() => {
    const timer = setInterval(() => setTitle(carolAt(Math.max(0, chainNow() - startedAt))), 1_000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return title;
}

/** Turns the race music on and off and sets its volume. */
export function MusicControl({ startedAt }: { startedAt: number }) {
  const audible = useSound((state) => state.on && state.music);
  const volume = useSound((state) => state.volume);
  const toggle = useSound((state) => state.toggleMusic);
  const setVolume = useSound((state) => state.setVolume);
  const carol = useCarol(startedAt);

  return (
    <div className="flex h-11 items-center gap-3 rounded-full bg-board pr-4.5 text-sm text-mute portrait:pr-0">
      <button
        type="button"
        onClick={toggle}
        aria-label={audible ? "Turn music off" : "Turn music on"}
        className={`${ROUND_BUTTON} text-chalk`}
      >
        <MusicIcon on={audible} />
      </button>
      <span className="whitespace-nowrap portrait:hidden">{carol}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={volume}
        onChange={(event) => setVolume(Number(event.target.value))}
        aria-label="Music volume"
        className="h-11 w-22.5 cursor-pointer accent-gold portrait:hidden"
      />
    </div>
  );
}
