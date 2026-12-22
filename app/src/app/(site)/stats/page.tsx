import { type RoomSnapshot, SEATS, isBot, payouts, roomState } from "@bagdraft/sdk";
import Link from "next/link";

import { client } from "@/lib/chain";
import { shortKey, usd } from "@/lib/format";

export const revalidate = 30;

export const metadata = { title: "BAGDRAFT: stats" };

function summarize(rooms: RoomSnapshot[]) {
  const finished = rooms.filter(({ account }) => {
    const state = roomState(account);
    return state === "ended" || state === "settled";
  });
  const players = new Set<string>();
  let humanSeats = 0;
  let volume = 0n;
  let paidOut = 0n;
  for (const { account } of finished) {
    const split = payouts(account);
    volume += split.pot;
    paidOut += split.winner + split.runnerUp;
    for (let seat = 0; seat < SEATS; seat++) {
      if (isBot(account, seat)) continue;
      humanSeats++;
      players.add(account.seats[seat]!.toBase58());
    }
  }
  return { finished, players: players.size, humanSeats, volume, paidOut };
}

/** Totals across every finished room, read from the program's accounts on Solana. */
export default async function StatsPage() {
  const rooms = await client.listRooms().catch(() => []);
  const { finished, players, humanSeats, volume, paidOut } = summarize(rooms);
  const recent = [...finished].sort((a, b) => Number(b.id - a.id)).slice(0, 10);

  const figures = [
    { label: "Rooms played", value: finished.length.toLocaleString("en-US") },
    { label: "Players", value: players.toLocaleString("en-US") },
    { label: "Seats taken by players", value: humanSeats.toLocaleString("en-US") },
    { label: "Buy-in volume", value: usd(volume) },
    { label: "Paid to winners", value: usd(paidOut) },
  ];

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="font-display text-6xl font-black leading-none">Stats</h1>
      <p className="mt-3 text-mute">
        Read from the program&apos;s room accounts on Solana devnet, in test dollars. Updated every
        30 seconds.
      </p>

      <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-8 border-y border-line py-8 md:grid-cols-5">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="text-sm text-mute">{figure.label}</dt>
            <dd className="tabular mt-1 font-display text-5xl font-black">{figure.value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-12 font-display text-3xl font-extrabold">Latest winners</h2>
      {recent.length === 0 ? (
        <p className="mt-4 text-mute">No room has finished yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {recent.map(({ id, account }) => {
            const winner = isBot(account, account.winner)
              ? "A house bot"
              : shortKey(account.seats[account.winner]!);
            return (
              <li key={id.toString()} className="flex items-center gap-6 py-4">
                <span className="w-28 font-display text-2xl font-extrabold">
                  Room {id.toString()}
                </span>
                <span className="text-mute">
                  {winner} took {usd(payouts(account).winner)}
                </span>
                <Link href={`/room/${id}`} className="ml-auto text-ice underline">
                  See the board
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
