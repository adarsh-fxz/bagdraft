import { CATALOG, Tier } from "@bagdraft/sdk";
import Link from "next/link";

import { TIER_STYLE } from "@/lib/tiers";

/** An example finished board: six bags, one row per round, snake order. */
const EXAMPLE_BOARD = [
  ["SOL", "BTC", "WIF", "ETH", "HYPE", "BONK"],
  ["JUP", "PEPE", "TAO", "FARTCOIN", "DOGE", "RENDER"],
  ["POPCAT", "ONDO", "SUI", "JTO", "TRUMP", "XRP"],
];
const EXAMPLE_PLAYERS = ["You", "Bot 1", "maya.sol", "Bot 2", "7Kq…9fA", "Bot 3"];

const tierOf = (symbol: string) =>
  CATALOG.find((token) => token.symbol === symbol)?.tier ?? Tier.Alt;

const STEPS = [
  {
    title: "Buy in",
    body: "Six seats, $20 each in test dollars. Invite friends or let house bots fill the room.",
  },
  {
    title: "The deal",
    body: "Verifiable randomness deals eighteen tokens across blue chips, alts and memes, and sets the pick order.",
  },
  {
    title: "The draft",
    body: "Snake draft, three rounds, ten seconds a pick. Seal one pick as captain: its move counts twice, and nobody sees it until the final bell.",
  },
  {
    title: "The race",
    body: "Bags race on live oracle prices. The best bag at the final bell takes 70% of the pot, second takes 25%.",
  },
];

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto max-w-6xl px-5 pt-16 pb-20">
        <h1 className="font-display text-[clamp(4rem,12vw,9rem)] font-black leading-[0.85]">
          Draft your bag.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-mute">
          A fantasy draft where the players are real tokens. Six people snake-draft three tokens
          each, the bags race on live prices, and the best bag takes the pot.
        </p>
        <div className="mt-8 flex gap-4">
          <Link
            href="/play"
            className="rounded-sm bg-gold px-6 py-3 font-display text-2xl font-black text-navy"
          >
            Play a room
          </Link>
          <Link
            href="/how-it-works"
            className="rounded-sm border border-line px-6 py-3 font-display text-2xl font-black hover:border-mute"
          >
            How it works
          </Link>
        </div>

        <figure className="mt-16 overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed border-collapse">
            <thead>
              <tr>
                {EXAMPLE_PLAYERS.map((player) => (
                  <th
                    key={player}
                    scope="col"
                    className="border-b border-line px-3 pb-3 text-left font-display text-lg font-extrabold text-mute"
                  >
                    {player}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EXAMPLE_BOARD.map((round, index) => (
                <tr key={index}>
                  {round.map((symbol) => (
                    <td key={symbol} className="p-1">
                      <div
                        className={`flex h-16 items-center rounded-sm border-l-4 bg-board px-3 font-display text-2xl font-extrabold ${
                          TIER_STYLE[tierOf(symbol)].border
                        }`}
                      >
                        {symbol}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <figcaption className="mt-3 text-sm text-mute">
            An example board after three rounds. Colors mark the tier:{" "}
            <span className="text-ice">blue chip</span>, <span className="text-violet">alt</span>,{" "}
            <span className="text-flare">meme</span>.
          </figcaption>
        </figure>
      </section>

      <section className="border-t border-line">
        <ol className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <p className="tabular font-display text-5xl font-black text-line">{index + 1}</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold">{step.title}</h2>
              <p className="mt-2 text-mute">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
