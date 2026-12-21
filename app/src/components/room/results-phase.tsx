"use client";

import { type RoomSnapshot, isBot, payouts, roomState, toBigInt } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";
import { useMemo, useState } from "react";

import { explorerAccount } from "@/lib/chain";
import { usd } from "@/lib/format";

import { seatLabel } from "./seats";
import { Standings } from "./standings";

interface ResultsPhaseProps {
  room: RoomSnapshot;
  me: PublicKey | null;
}

/** "You take $30" or "Bot 2 takes $84". */
const takes = (name: string, amount: string) =>
  `${name} ${name === "You" ? "take" : "takes"} ${amount}`;

const hex = (bytes: readonly number[]) =>
  bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("");

export function ResultsPhase({ room, me }: ResultsPhaseProps) {
  const { account } = room;
  const settled = roomState(account) === "settled";
  const exitPrices = useMemo(() => account.exitPrices.map((value) => toBigInt(value)), [account]);
  const split = payouts(account);
  const [copied, setCopied] = useState(false);

  const winnerName = seatLabel(account, account.winner, me);
  const runnerUpName = seatLabel(account, account.runnerUp, me);
  const iWon =
    me !== null && !isBot(account, account.winner) && account.seats[account.winner]!.equals(me);

  const share = async () => {
    const text = iWon
      ? `My bag won Room ${room.id} on BAGDRAFT, a fantasy draft of real tokens on Solana.`
      : `${winnerName} won Room ${room.id} on BAGDRAFT, a fantasy draft of real tokens on Solana.`;
    await navigator.clipboard.writeText(`${text} ${window.location.href}`);
    setCopied(true);
  };

  return (
    <div className="flex flex-col gap-10">
      <section className="border-l-8 border-gold bg-board-raised px-6 py-6">
        <p className="text-sm text-mute">Final bell</p>
        <p className="font-display text-6xl font-black text-gold">
          {iWon ? "Your bag wins" : `${winnerName} wins`}
        </p>
        <p className="mt-2 text-mute">
          {takes(winnerName, usd(split.winner))}, {takes(runnerUpName, usd(split.runnerUp))}.{" "}
          {settled ? "Paid out on Solana." : "Sending results to Solana and paying out…"}
        </p>
        <button
          type="button"
          onClick={share}
          className="mt-4 rounded-sm border border-chalk px-4 py-2 font-semibold hover:bg-chalk hover:text-navy"
        >
          {copied ? "Copied a share message" : "Copy a share message"}
        </button>
      </section>

      <Standings room={account} me={me} prices={exitPrices} />
      <p className="text-sm text-mute">
        Captains, marked ×2, were sealed on the private rollup and revealed at the final bell.
      </p>

      <section className="text-sm text-mute">
        <h2 className="mb-2 font-display text-2xl font-extrabold text-chalk">Check this room</h2>
        <p>
          The pack and pick order came from MagicBlock VRF randomness{" "}
          <code className="break-all text-chalk">{hex(account.randomness).slice(0, 32)}…</code>.
          Entry and exit prices, every pick and the final scores are stored in the{" "}
          <a
            href={explorerAccount(room.address)}
            target="_blank"
            rel="noreferrer"
            className="text-ice underline"
          >
            room account
          </a>
          .
        </p>
      </section>
    </div>
  );
}
