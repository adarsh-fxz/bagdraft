"use client";

import { type ConfigAccount, type RoomSnapshot, SEATS, seatOf, toBigInt } from "@bagdraft/sdk";
import type { Keypair } from "@solana/web3.js";
import { useState } from "react";

import { useNow } from "@/hooks/use-now";
import { client } from "@/lib/chain";
import { send } from "@/lib/rollup";
import { usd } from "@/lib/format";

import { seatLabel } from "./seats";

interface LobbyPhaseProps {
  room: RoomSnapshot;
  config: ConfigAccount | null;
  keypair: Keypair | null;
}

/** Seats filling up. Anyone can join; the creator can start with bots at any time. */
export function LobbyPhase({ room, config, keypair }: LobbyPhaseProps) {
  const { account } = room;
  const now = useNow(1_000);
  const [busy, setBusy] = useState<"join" | "bots" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const me = keypair?.publicKey ?? null;
  const seated = me ? seatOf(account, me) !== null : false;
  const isCreator = me !== null && account.creator.equals(me);
  const fillOpensIn = Number(toBigInt(account.fillDeadline)) - now;
  const canFill = account.seatCount < SEATS && (isCreator || fillOpensIn <= 0);

  const act = async (kind: "join" | "bots") => {
    if (!keypair || !config) return;
    setBusy(kind);
    setError(null);
    try {
      const instruction =
        kind === "join"
          ? await client.joinRoomIx({
              player: keypair.publicKey,
              roomId: room.id,
              mint: config.mint,
            })
          : await client.fillWithBotsIx({
              caller: keypair.publicKey,
              roomId: room.id,
              houseVault: config.houseVault,
            });
      await send("base", [instruction], keypair);
    } catch {
      setError(
        kind === "join"
          ? "Joining failed. Check you have test funds for the buy-in."
          : "Starting with bots failed. Try again.",
      );
    } finally {
      setBusy(null);
    }
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
  };

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_20rem]">
      <section>
        <h2 className="font-display text-5xl font-black">
          {account.seatCount} of {SEATS} seats taken
        </h2>
        <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Array.from({ length: SEATS }, (_, seat) => (
            <li
              key={seat}
              className={`flex h-20 items-center rounded-sm px-4 font-display text-2xl font-extrabold ${
                seat < account.seatCount ? "bg-board" : "border border-dashed border-line text-mute"
              }`}
            >
              {seat < account.seatCount ? seatLabel(account, seat, me) : "Open seat"}
            </li>
          ))}
        </ol>
      </section>

      <aside className="flex flex-col gap-3">
        <p className="text-mute">
          Buy-in {usd(toBigInt(account.buyIn))}. The draft starts the moment all six seats are
          taken.
        </p>
        {!seated && (
          <button
            type="button"
            onClick={() => act("join")}
            disabled={busy !== null}
            className="rounded-sm bg-gold px-5 py-3 font-display text-2xl font-black text-navy disabled:opacity-50"
          >
            {busy === "join" ? "Joining…" : "Take a seat"}
          </button>
        )}
        <button
          type="button"
          onClick={() => act("bots")}
          disabled={!canFill || busy !== null}
          className="rounded-sm border border-chalk px-5 py-3 font-display text-2xl font-black disabled:opacity-40"
        >
          {busy === "bots" ? "Seating bots…" : "Start now with bots"}
        </button>
        {!isCreator && fillOpensIn > 0 && (
          <p className="text-sm text-mute">
            Bots can be seated in {Math.ceil(fillOpensIn)}s, or by the host at any time.
          </p>
        )}
        <button type="button" onClick={copyLink} className="text-left text-sm text-ice underline">
          {copied ? "Room link copied" : "Copy the room link to invite friends"}
        </button>
        {error && <p className="text-sm text-loss">{error}</p>}
      </aside>
    </div>
  );
}
