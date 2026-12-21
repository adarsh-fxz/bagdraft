"use client";

import { roomState } from "@bagdraft/sdk";
import { useEffect } from "react";

import { useConfig } from "@/hooks/use-config";
import { useRoom } from "@/hooks/use-room";
import { useRoomDriver } from "@/hooks/use-room-driver";
import { useWallet } from "@/lib/wallet";

import { DraftPhase } from "./draft-phase";
import { LobbyPhase } from "./lobby-phase";
import { RacePhase } from "./race-phase";
import { ResultsPhase } from "./results-phase";

const STATUS: Record<string, string> = {
  starting: "Moving the room to the rollup",
  dealing: "Dealing the pack with verifiable randomness",
  dealt: "Pack dealt. Starting the clock",
};

export function RoomView({ id }: { id: bigint }) {
  const { room, error } = useRoom(id);
  const config = useConfig();
  const { player, load } = useWallet();
  const activity = useRoomDriver(room, config, player?.signer ?? null);

  useEffect(load, [load]);

  if (!room) {
    return (
      <p className="py-20 text-mute">
        {error?.includes("does not exist") ? `Room ${id} does not exist.` : "Loading the room…"}
      </p>
    );
  }

  const state = roomState(room.account);
  const me = player?.authority ?? null;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-baseline gap-4">
        <h1 className="font-display text-3xl font-black text-mute">Room {id.toString()}</h1>
        {activity && <p className="text-sm text-mute">{activity}…</p>}
      </header>

      {state === "open" && <LobbyPhase room={room} config={config} player={player} />}
      {state in STATUS && (
        <p aria-live="polite" className="py-16 font-display text-5xl font-black">
          {STATUS[state]}…
        </p>
      )}
      {state === "drafting" && <DraftPhase room={room} player={player} />}
      {state === "live" && <RacePhase room={room} me={me} />}
      {(state === "ended" || state === "settled") && <ResultsPhase room={room} me={me} />}
      {state === "cancelled" && (
        <section className="py-16">
          <p className="font-display text-5xl font-black">Room called off</p>
          <p className="mt-3 max-w-xl text-mute">
            Every buy-in goes back to its owner: players get theirs in test dollars, and the house
            takes back what it put in for bots.
          </p>
        </section>
      )}
    </div>
  );
}
