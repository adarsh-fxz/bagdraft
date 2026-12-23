import type { Metadata } from "next";
import Link from "next/link";

import { buttonStyle } from "@/components/ui/button";

export const metadata: Metadata = { title: "BAGDRAFT: how it works" };

type Layer = "Solana" | "MagicBlock";

/** The two places a room lives, and what each one is trusted with. */
const LAYERS: { name: Layer; role: string; jobs: string[] }[] = [
  {
    name: "Solana",
    role: "Holds the seats and the money",
    jobs: [
      "Players and bots take six seats",
      "Buy-ins wait in the room’s own vault",
      "The winner and runner-up are paid",
    ],
  },
  {
    name: "MagicBlock",
    role: "Runs the game",
    jobs: [
      "VRF deals the tokens and the draft order",
      "Picks are free and need no popups",
      "A crank keeps the clock, with no server",
      "Captains stay sealed in a TEE until the race",
      "The price oracle scores the race",
    ],
  },
];

const STEPS: { title: string; layer: Layer; body: string }[] = [
  {
    title: "Take a seat",
    layer: "Solana",
    body: "Your buy-in goes into a vault owned by the room. The vault never leaves Solana, and only a payout or a refund can move what is in it. Play with a guest wallet that this page keeps in your browser, or connect your own.",
  },
  {
    title: "Sign once",
    layer: "Solana",
    body: "Your own wallet signs the buy-in and approves a session key for one hour. That key signs every pick and captain after it, so the draft never stops for a popup.",
  },
  {
    title: "The room moves over",
    layer: "MagicBlock",
    body: "With six seats taken, the room is delegated to MagicBlock’s Private Ephemeral Rollup, which runs inside a TEE. The program itself names that rollup, so whoever starts the room cannot send it anywhere else.",
  },
  {
    title: "The deal",
    layer: "MagicBlock",
    body: "MagicBlock VRF supplies the randomness that picks six tokens from each tier and sets the draft order. Nobody, including us, can choose the deal.",
  },
  {
    title: "The draft",
    layer: "MagicBlock",
    body: "Everyone picks three tokens in snake order. A Hydra crank calls the room about once a second: it picks for bots and for anyone who runs out of time.",
  },
  {
    title: "The captain",
    layer: "MagicBlock",
    body: "You wrap one of your picks, and its move counts twice. If you do not choose, the program takes your first pick, as it always does for bots. Until the race starts, the TEE refuses every read of the captains. Then the program opens them all at once, when nobody can change a choice any more, so the standings you watch are the real ones.",
  },
  {
    title: "The race",
    layer: "MagicBlock",
    body: "The race lasts one to ten minutes. At the start and at the finish the program reads every token from the MagicBlock Pricing Oracle, refuses prices older than three seconds, and scores the bags with whole-number math.",
  },
  {
    title: "The payout",
    layer: "Solana",
    body: "The room and its result are committed back to Solana. The vault pays 70% to the winner and 25% to the runner-up, and the house keeps 5%.",
  },
  {
    title: "If a room cannot start",
    layer: "Solana",
    body: "The host can call off a room before it fills, and anyone can once it has sat unfilled for ten minutes. If the randomness never arrives, anyone can abort the room after two minutes. Either way every buy-in goes back to its owner.",
  },
];

const LAYER_TEXT: Record<Layer, string> = { Solana: "text-chalk", MagicBlock: "text-gold" };

export default function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
      <h1 className="font-display text-5xl font-extrabold sm:text-6xl">How a room works</h1>
      <p className="mt-4 max-w-2xl text-lg text-pretty text-mute">
        Everything that decides a winner happens on-chain. Solana keeps the money safe, and
        MagicBlock makes the game fast, fair and secret where it has to be.
      </p>

      <div className="mt-10 grid items-stretch gap-4 md:grid-cols-[1fr_auto_1.15fr]">
        <LayerPanel {...LAYERS[0]!} />
        <div
          aria-hidden
          className="flex items-center justify-center gap-6 text-sm font-semibold whitespace-nowrap text-mute md:flex-col"
        >
          <span>
            Full room <b className="text-gold max-md:hidden">→</b>
            <b className="text-gold md:hidden">↓</b>
          </span>
          <span>
            <b className="text-gold max-md:hidden">←</b>
            <b className="text-gold md:hidden">↑</b> Result
          </span>
        </div>
        <LayerPanel {...LAYERS[1]!} />
      </div>

      <h2 className="mt-16 font-display text-3xl font-extrabold">Step by step</h2>
      <ol className="mt-6 divide-y divide-line border-y border-line">
        {STEPS.map(({ title, layer, body }) => (
          <li key={title} className="grid gap-x-8 gap-y-1 py-6 sm:grid-cols-[13rem_1fr]">
            <div>
              <h3 className="font-display text-xl font-extrabold">{title}</h3>
              <p className={`text-sm font-semibold ${LAYER_TEXT[layer]}`}>On {layer}</p>
            </div>
            <p className="text-pretty text-mute">{body}</p>
          </li>
        ))}
      </ol>
      <Link href="/play" className={`${buttonStyle()} mt-12`}>
        Play a room
      </Link>
    </main>
  );
}

function LayerPanel({ name, role, jobs }: (typeof LAYERS)[number]) {
  return (
    <section className="rounded-2xl bg-board p-6 shadow-panel">
      <h2 className={`font-display text-3xl font-extrabold ${LAYER_TEXT[name]}`}>{name}</h2>
      <p className="mt-1 text-mute">{role}</p>
      <ul className="mt-5 grid gap-2.5 font-semibold">
        {jobs.map((job) => (
          <li key={job} className="border-t border-line pt-2.5">
            {job}
          </li>
        ))}
      </ul>
    </section>
  );
}
