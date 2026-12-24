"use client";

import { SEATS, payouts, toBigInt } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { Button, buttonStyle } from "@/components/ui/button";
import { Face } from "@/components/ui/sprites";
import { useAction } from "@/hooks/use-action";
import { useNames } from "@/hooks/use-names";
import { useNow } from "@/hooks/use-now";
import { useRecentRooms } from "@/hooks/use-recent-rooms";
import { askForPlayer } from "@/lib/ask-player";
import { type Names, ago, duration, ordinal, pct, trend, usd } from "@/lib/format";
import { type Game, finalRanking, playersIn, viewRoom } from "@/lib/game";
import type { Listing } from "@/lib/recent-rooms";
import { joinRoom } from "@/lib/rooms";
import { useWallet } from "@/lib/wallet";

const STATUS: Record<Listing["state"], string> = {
  open: "Starting",
  starting: "Playing now",
  dealing: "Playing now",
  dealt: "Playing now",
  drafting: "Playing now",
  live: "Playing now",
  playing: "Playing now",
  ended: "Finished",
  settled: "Finished",
  cancelled: "Called off",
};

/** Longest usual time from opening a room to its race: the lobby, the deal and the draft. */
const PREPARING_SECONDS = 15 * 60;

const isWaiting = ({ state, account }: Listing) => state === "open" && account.seatCount < SEATS;

/** Rooms with free sleds first, then the newest ones to watch or look back at. */
export function RoomList() {
  const { rooms, failed } = useRecentRooms();
  const player = useWallet((state) => state.player);
  const names = useNames(
    useMemo(() => playersIn((rooms ?? []).map(({ account }) => account)), [rooms]),
  );
  const now = useNow(15_000);
  const router = useRouter();
  const { busy, error, run } = useAction<string>();

  const join = async (id: bigint) => {
    if (!(await askForPlayer())) return;
    await run(
      id.toString(),
      async () => {
        await joinRoom(id);
        router.push(`/room/${id}`);
      },
      "You did not get a seat. Someone may have been faster.",
    );
  };

  const sorted = rooms && [...rooms].sort((a, b) => Number(isWaiting(b)) - Number(isWaiting(a)));

  return (
    <section>
      <h2 className="font-display text-3xl font-extrabold">Rooms</h2>
      {error && (
        <p role="alert" className="mt-3 text-sm text-loss">
          {error}
        </p>
      )}
      {!sorted && (
        <p className="mt-4 text-mute">
          {failed ? "Solana is not answering. Trying again…" : "Loading rooms…"}
        </p>
      )}
      {sorted?.length === 0 && <p className="mt-4 text-mute">No rooms yet. Open the first one.</p>}
      <ul className="mt-4 divide-y divide-line border-y border-line empty:hidden">
        {sorted?.map((room) => (
          <RoomRow
            key={room.id.toString()}
            room={room}
            viewer={player?.authority ?? null}
            names={names}
            now={now}
            joining={busy === room.id.toString()}
            disabled={busy !== null}
            onJoin={() => void join(room.id)}
          />
        ))}
      </ul>
    </section>
  );
}

interface RoomRowProps {
  room: Listing;
  viewer: PublicKey | null;
  names: Names;
  /** Unix seconds. */
  now: number;
  joining: boolean;
  disabled: boolean;
  onJoin: () => void;
}

function RoomRow({ room, viewer, names, now, joining, disabled, onJoin }: RoomRowProps) {
  const { id, state, account } = room;
  const game = viewRoom(room, viewer, names);
  const seated = game.me !== null;
  const waiting = isWaiting(room);
  const finished = state === "settled" || state === "ended";
  // Solana does not see a race end on the rollup, only that the room should be back by now.
  const overdue =
    state === "playing" &&
    now - Number(toBigInt(account.createdAt)) > PREPARING_SECONDS + game.matchSeconds;
  const since = finished ? game.endsAt : Number(toBigInt(account.createdAt));

  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 py-4 xl:grid-cols-[9.5rem_auto_1fr_auto]">
      <div>
        <p className="tabular text-lg leading-tight font-bold">Room {id.toString()}</p>
        <p className="tabular text-sm whitespace-nowrap text-mute">
          {duration(game.matchSeconds)} race · {ago(now - since)}
        </p>
      </div>
      <span className="flex -space-x-2 max-xl:order-1">
        {Array.from({ length: SEATS }, (_, seat) => (
          <Face
            key={seat}
            seat={seat}
            size={8}
            className={`ring-2 ${
              finished && seat === account.winner ? "relative z-1 ring-gold" : "ring-navy"
            } ${seat < account.seatCount ? "" : "opacity-25 grayscale"}`}
          />
        ))}
      </span>
      <div className="text-sm text-mute max-xl:order-1 max-xl:text-right">
        {finished ? (
          <Outcome room={room} game={game} />
        ) : waiting ? (
          `${SEATS - account.seatCount} free`
        ) : overdue ? (
          "Waiting for its payout"
        ) : (
          STATUS[state]
        )}
      </div>
      <div className="text-right">
        {waiting && !seated ? (
          <Button size="sm" onClick={onJoin} disabled={disabled}>
            {joining ? "Joining…" : "Take a sled"}
          </Button>
        ) : (
          state !== "cancelled" && (
            <Link href={`/room/${id}`} className={buttonStyle("raised", "sm")}>
              {finished || overdue ? "See result" : seated ? "Back to my room" : "Watch"}
            </Link>
          )
        )}
      </div>
    </li>
  );
}

/** Who won and with what return, and the viewer's own place. */
function Outcome({ room: { account }, game }: { room: Listing; game: Game }) {
  const order = finalRanking(account);
  const winner = game.seats[account.winner]!;
  const score = Number(toBigInt(account.scores[account.winner]!));
  return (
    <>
      <p className={`font-semibold ${winner.mine ? "text-gold" : "text-chalk"}`}>
        {winner.name} won {usd(payouts(account).winner)}
      </p>
      <p>
        <span className={`tabular font-semibold ${trend(score)}`}>{pct(score)}</span>
        {game.me !== null && !winner.mine && ` · You came ${ordinal(order.indexOf(game.me) + 1)}`}
      </p>
    </>
  );
}
