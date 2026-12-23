"use client";

import {
  ABANDON_SECONDS,
  type ConfigAccount,
  type RoomSnapshot,
  SEATS,
  toBigInt,
} from "@bagdraft/sdk";
import { useCallback, useState } from "react";

import { Button } from "@/components/ui/button";
import { LinkIcon } from "@/components/ui/icons";
import { useAction } from "@/hooks/use-action";
import { useCardAhead } from "@/hooks/use-card-ahead";
import { useNow } from "@/hooks/use-now";
import { askForPlayer } from "@/lib/ask-player";
import { client } from "@/lib/chain";
import { duration, usd } from "@/lib/format";
import type { Game } from "@/lib/game";
import { fillWithBots, joinRoom } from "@/lib/rooms";
import { inviteText } from "@/lib/share";
import { type Player, sendAsOwner } from "@/lib/wallet";

import { ShareDialog } from "./share-dialog";

interface LobbyPanelProps {
  room: RoomSnapshot;
  game: Game;
  config: ConfigAccount | null;
  player: Player | null;
}

/** Seats filling up. Anyone can join; the host can seat bots or call the room off. */
export function LobbyPanel({ room, game, config, player }: LobbyPanelProps) {
  const { account } = room;
  const now = useNow(1_000);
  const { busy, error, run } = useAction<"join" | "bots" | "cancel">();
  const [inviting, setInviting] = useState(false);
  const stopInviting = useCallback(() => setInviting(false), []);

  const seated = game.me !== null;
  useCardAhead(room.id, seated);
  const hosting = player !== null && account.creator.equals(player.authority);
  const botsOpenIn = Math.ceil(Number(toBigInt(account.fillDeadline)) - now);
  const canFill = hosting || botsOpenIn <= 0;
  const canCancel = hosting || (seated && botsOpenIn + ABANDON_SECONDS <= 0);
  const taken = account.seatCount;

  const join = async () => {
    if (!(await askForPlayer())) return;
    await run("join", () => joinRoom(room.id), "You did not get a seat. Try again.");
  };

  const startWithBots = async () => {
    if (!(await askForPlayer())) return;
    await run("bots", () => fillWithBots(room.id), "The bots did not sit down. Try again.");
  };

  const cancel = async () => {
    if (!player || !config) return;
    await sendAsOwner([await client.refundIx({ caller: player.authority, room, config })]);
  };

  return (
    <section className="absolute top-45 left-10 ml-(--reach) w-80 rounded-2xl bg-board p-6 shadow-panel portrait:inset-x-3 portrait:top-120 portrait:w-auto portrait:p-4">
      <h2 className="font-display text-3xl font-extrabold portrait:text-2xl">
        {taken} of {SEATS} sleds taken
      </h2>
      <p className="mt-2 text-base text-pretty text-mute portrait:text-sm">
        {seated
          ? `Your ${usd(toBigInt(account.buyIn))} is in. The draft starts when all six sleds are taken, then the bags race for ${duration(game.matchSeconds)}.`
          : `Joining costs ${usd(toBigInt(account.buyIn))} in test dollars, which we give you. The race lasts ${duration(game.matchSeconds)}.`}
      </p>

      <div className="mt-5 flex flex-col gap-2.5 portrait:mt-3 portrait:grid portrait:grid-cols-2 portrait:gap-2">
        {!seated && (
          <Button onClick={() => void join()} disabled={busy !== null}>
            {busy === "join" ? "Joining…" : "Take a sled"}
          </Button>
        )}
        {(seated || canFill) && (
          <Button
            variant={seated && canFill ? "primary" : "raised"}
            onClick={() => void startWithBots()}
            disabled={!canFill || busy !== null}
          >
            {busy === "bots"
              ? "Seating bots…"
              : canFill
                ? "Start with bots"
                : `Bots can join in ${botsOpenIn}s`}
          </Button>
        )}
        <Button variant="raised" onClick={() => setInviting(true)}>
          <LinkIcon />
          Invite friends
        </Button>
      </div>

      {canCancel && (
        <button
          type="button"
          onClick={() => run("cancel", cancel, "The room was not cancelled. Try again.")}
          disabled={busy !== null || !config}
          className="mt-4 text-sm text-mute underline underline-offset-4 hover:text-chalk portrait:mt-3"
        >
          {busy === "cancel" ? "Refunding everyone…" : "Cancel and refund everyone"}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-loss portrait:mt-3">
          {error}
        </p>
      )}
      {inviting && (
        <ShareDialog
          title="Invite friends"
          main="link"
          roomId={room.id}
          text={inviteText(game.matchSeconds)}
          alt={`An invitation to race in room ${room.id}`}
          onClose={stopInviting}
        />
      )}
    </section>
  );
}
