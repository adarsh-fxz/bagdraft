"use client";

import { SEATS, seatOf } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button, buttonStyle } from "@/components/ui/button";
import { Face } from "@/components/ui/sprites";
import { useAction } from "@/hooks/use-action";
import { useRecentRooms } from "@/hooks/use-recent-rooms";
import { askForPlayer } from "@/lib/ask-player";
import type { Listing } from "@/lib/recent-rooms";
import { joinRoom } from "@/lib/rooms";
import { useWallet } from "@/lib/wallet";

const STATUS: Record<Listing["state"], string> = {
  open: "",
  starting: "Playing now",
  dealing: "Playing now",
  dealt: "Playing now",
  drafting: "Playing now",
  live: "Playing now",
  playing: "Playing now",
  ended: "Paying out",
  settled: "Finished",
  cancelled: "Called off",
};

const isWaiting = ({ state, account }: Listing) =>
  state === "open" && account !== null && account.seatCount < SEATS;

/** Rooms with free sleds first, then the newest ones to watch or look back at. */
export function RoomList() {
  const { rooms, failed } = useRecentRooms();
  const player = useWallet((state) => state.player);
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
  joining: boolean;
  disabled: boolean;
  onJoin: () => void;
}

function RoomRow({ room, viewer, joining, disabled, onJoin }: RoomRowProps) {
  const { id, state, account } = room;
  const waiting = isWaiting(room);
  const seated = account !== null && viewer !== null && seatOf(account, viewer) !== null;
  const taken = account?.seatCount ?? SEATS;
  const finished = state === "settled" || state === "ended";

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4">
      <span className="tabular w-24 text-lg font-bold">Room {id.toString()}</span>
      <span className="flex -space-x-2 max-sm:order-last max-sm:w-full">
        {Array.from({ length: SEATS }, (_, seat) => (
          <Face
            key={seat}
            seat={seat}
            size={8}
            className={`ring-2 ring-navy ${seat < taken ? "" : "opacity-25 grayscale"}`}
          />
        ))}
      </span>
      <span className="text-sm text-mute">
        {waiting ? `${SEATS - taken} free` : state === "open" ? "Starting" : STATUS[state]}
      </span>
      <span className="ml-auto">
        {waiting && !seated ? (
          <Button size="sm" onClick={onJoin} disabled={disabled}>
            {joining ? "Joining…" : "Take a sled"}
          </Button>
        ) : (
          state !== "cancelled" && (
            <Link href={`/room/${id}`} className={buttonStyle("raised", "sm")}>
              {seated && !finished ? "Back to my room" : finished ? "See result" : "Watch"}
            </Link>
          )
        )}
      </span>
    </li>
  );
}
