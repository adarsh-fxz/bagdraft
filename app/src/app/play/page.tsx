"use client";

import {
  DELEGATION_PROGRAM_ID,
  PROGRAM_ID,
  type RoomAccount,
  SEATS,
  roomPda,
  roomState,
  seatOf,
} from "@bagdraft/sdk";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useBalances } from "@/hooks/use-balances";
import { useConfig } from "@/hooks/use-config";
import { baseConnection, client } from "@/lib/chain";
import { usd } from "@/lib/format";
import { send } from "@/lib/rollup";
import { useWallet } from "@/lib/wallet";

const MATCH_LENGTHS = [
  { seconds: 120, label: "2 min" },
  { seconds: 600, label: "10 min" },
  { seconds: 3_600, label: "1 hour" },
];
const RECENT_ROOMS = 12;

interface Listing {
  id: bigint;
  account: RoomAccount | null;
  inPlay: boolean;
}

export default function PlayPage() {
  const router = useRouter();
  const config = useConfig();
  const keypair = useWallet((state) => state.keypair);
  const { balances } = useBalances(keypair?.publicKey ?? null);
  const [matchSeconds, setMatchSeconds] = useState(120);
  const [rooms, setRooms] = useState<Listing[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    const latest = await client.fetchConfig();
    const next = BigInt(latest.nextRoomId.toString());
    const ids: bigint[] = [];
    for (let id = next - 1n; id >= 0n && ids.length < RECENT_ROOMS; id--) ids.push(id);
    const infos = await baseConnection.getMultipleAccountsInfo(ids.map((id) => roomPda(id)));
    const listings: Listing[] = [];
    ids.forEach((id, index) => {
      const info = infos[index];
      if (info?.owner.equals(DELEGATION_PROGRAM_ID)) {
        listings.push({ id, account: null, inPlay: true });
      } else if (info?.owner.equals(PROGRAM_ID)) {
        try {
          listings.push({ id, account: client.decodeRoom(info.data), inPlay: false });
        } catch {
          // Rooms from an earlier account layout are not listed.
        }
      }
    });
    setRooms(listings);
  }, []);

  useEffect(() => {
    void loadRooms();
    const timer = setInterval(() => void loadRooms(), 4_000);
    return () => clearInterval(timer);
  }, [loadRooms]);

  const canAfford = config && balances ? balances.tokens >= BigInt(config.buyIn.toString()) : false;

  const run = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const openRoom = () =>
    run("open", async () => {
      if (!keypair) return;
      const latest = await client.fetchConfig();
      const id = BigInt(latest.nextRoomId.toString());
      await send(
        "base",
        [await client.createRoomIx({ creator: keypair.publicKey, config: latest, matchSeconds })],
        keypair,
      );
      router.push(`/room/${id}`);
    });

  const joinRoom = (id: bigint) =>
    run(`join-${id}`, async () => {
      if (!keypair || !config) return;
      await send(
        "base",
        [await client.joinRoomIx({ player: keypair.publicKey, roomId: id, mint: config.mint })],
        keypair,
      );
      router.push(`/room/${id}`);
    });

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <section className="grid gap-10 border-b border-line pb-12 md:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="font-display text-6xl font-black leading-none">Open a room</h1>
          <p className="mt-4 max-w-md text-mute">
            Buy in for {config ? usd(BigInt(config.buyIn.toString())) : "…"} in test dollars. Invite
            friends with the room link, or start right away and house bots take the empty seats.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <fieldset>
            <legend className="mb-2 text-sm text-mute">Match length after the draft</legend>
            <div className="flex gap-2">
              {MATCH_LENGTHS.map((option) => (
                <button
                  key={option.seconds}
                  type="button"
                  onClick={() => setMatchSeconds(option.seconds)}
                  aria-pressed={matchSeconds === option.seconds}
                  className={`rounded-sm border px-4 py-2 font-display text-xl font-extrabold ${
                    matchSeconds === option.seconds
                      ? "border-gold text-gold"
                      : "border-line text-mute hover:text-chalk"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            onClick={openRoom}
            disabled={!canAfford || busy !== null}
            className="rounded-sm bg-gold px-5 py-3 font-display text-2xl font-black text-navy disabled:opacity-50"
          >
            {busy === "open" ? "Opening…" : "Open room"}
          </button>
          {!canAfford && balances && (
            <p className="text-sm text-mute">Get test funds in the top bar to buy in.</p>
          )}
          {error && <p className="text-sm text-loss">{error}</p>}
        </div>
      </section>

      <section className="pt-10">
        <h2 className="font-display text-3xl font-extrabold">Recent rooms</h2>
        {rooms.length === 0 && <p className="mt-4 text-mute">No rooms yet. Open the first one.</p>}
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {rooms.map(({ id, account, inPlay }) => {
            const state = account ? roomState(account) : inPlay ? "live" : null;
            const seated = account && keypair ? seatOf(account, keypair.publicKey) !== null : false;
            const joinable = account && state === "open" && account.seatCount < SEATS && !seated;
            return (
              <li key={id.toString()} className="flex items-center gap-6 py-4">
                <span className="w-24 font-display text-2xl font-extrabold">
                  Room {id.toString()}
                </span>
                <span className="w-40 text-sm text-mute">
                  {account
                    ? state === "open"
                      ? `${account.seatCount} of ${SEATS} seated`
                      : state === "settled"
                        ? "Paid out"
                        : state === "cancelled"
                          ? "Called off"
                          : "Finished"
                    : inPlay
                      ? "Drafting or racing"
                      : ""}
                </span>
                <div className="ml-auto flex gap-3">
                  {joinable && (
                    <button
                      type="button"
                      onClick={() => joinRoom(id)}
                      disabled={!canAfford || busy !== null}
                      className="rounded-sm bg-gold px-4 py-2 font-semibold text-navy disabled:opacity-50"
                    >
                      {busy === `join-${id}` ? "Joining…" : "Take a seat"}
                    </button>
                  )}
                  <a
                    href={`/room/${id}`}
                    className="rounded-sm border border-line px-4 py-2 hover:border-mute"
                  >
                    {seated ? "Back to my room" : "Watch"}
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
