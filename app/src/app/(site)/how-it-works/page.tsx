import type { Metadata } from "next";
import Link from "next/link";

import { buttonStyle } from "@/components/ui/button";

export const metadata: Metadata = { title: "BAGDRAFT: how it works" };

const PIECES = [
  {
    title: "Seats and money stay on Solana",
    body: "Buy-ins go into a vault owned by the room. It never leaves Solana, and only the payout instruction can move it.",
  },
  {
    title: "Your wallet signs once",
    body: "Play with a guest wallet the page keeps in your browser, or connect your own. A wallet signs the buy-in and approves a one-hour session key, which signs every pick and captain seal, so the draft never stops for a popup.",
  },
  {
    title: "The room moves to a private rollup",
    body: "Once all six seats are taken, the room is delegated to a MagicBlock Private Ephemeral Rollup, which runs inside a TEE. Every pick there is free and lands in milliseconds, with no wallet popups.",
  },
  {
    title: "VRF deals the pack",
    body: "MagicBlock VRF supplies the randomness that picks six tokens from each tier and sets the draft order. Nobody, including us, can choose the deal.",
  },
  {
    title: "A crank runs the clock",
    body: "A Hydra crank calls the room every half second. It picks for bots and for anyone who runs out of time, and it starts and ends the race. There is no game server.",
  },
  {
    title: "Captains stay sealed",
    body: "Each player wraps one of their picks as captain, and its move counts twice. If you do not choose, your first pick is wrapped. Captains live in an account with a private permission that has no members, so the TEE refuses every read of it, including ours. Only the program reads it, at the final bell, when every captain is revealed.",
  },
  {
    title: "The oracle scores the bags",
    body: "At each bell the program reads every drafted token from the MagicBlock Pricing Oracle on the rollup, which republishes Pyth Lazer prices. Scores are computed on-chain with integer math.",
  },
  {
    title: "Results settle back to Solana",
    body: "After the final bell the room is committed back to Solana, and the winner and runner-up are paid from the vault.",
  },
  {
    title: "Rooms that cannot finish refund",
    body: "The host can call off a room before it fills, and anyone can once it has sat unfilled for ten minutes. If the randomness never arrives, anyone can abort the room after two minutes. Either way every buy-in goes back to its owner.",
  },
];

export default function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-5xl font-extrabold sm:text-6xl">How a room works</h1>
      <p className="mt-4 text-lg text-mute">
        Everything that decides a winner happens on-chain. Here is what runs where.
      </p>
      <ol className="mt-12 flex flex-col gap-9">
        {PIECES.map((piece) => (
          <li key={piece.title}>
            <h2 className="font-display text-2xl font-extrabold">{piece.title}</h2>
            <p className="mt-2 text-mute">{piece.body}</p>
          </li>
        ))}
      </ol>
      <Link href="/play" className={`${buttonStyle()} mt-12`}>
        Play a room
      </Link>
    </main>
  );
}
