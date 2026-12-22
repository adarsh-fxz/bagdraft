"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useOpenRoom } from "@/hooks/use-open-room";
import { duration } from "@/lib/format";
import { MATCH_LENGTHS, QUICK_MATCH_SECONDS } from "@/lib/rooms";

/** Opens a room for friends; its lobby has the invite link. */
export function OpenRoomForm() {
  const { open, opening, notice, error } = useOpenRoom();
  const [matchSeconds, setMatchSeconds] = useState<number>(QUICK_MATCH_SECONDS);

  return (
    <section className="rounded-2xl bg-board p-7 shadow-panel">
      <h2 className="font-display text-3xl font-extrabold">Open a room</h2>
      <p className="mt-2 text-pretty text-mute">
        Send the link to friends. Bots can take any seats they leave free.
      </p>
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold">Length of the race</legend>
        <div className="mt-2 flex rounded-xl bg-board-raised p-1">
          {MATCH_LENGTHS.map((seconds) => (
            <label
              key={seconds}
              className="flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold text-mute transition-colors hover:text-chalk has-checked:bg-gold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-gold"
            >
              <input
                type="radio"
                name="match-length"
                className="sr-only"
                checked={matchSeconds === seconds}
                onChange={() => setMatchSeconds(seconds)}
              />
              {duration(seconds)}
            </label>
          ))}
        </div>
      </fieldset>
      <Button className="mt-6 w-full" onClick={() => open(matchSeconds, false)} disabled={opening}>
        {opening ? "Opening your room…" : "Open room"}
      </Button>
      {notice && (
        <p role="status" className="mt-3 text-sm text-mute">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-loss">
          {error}
        </p>
      )}
    </section>
  );
}
