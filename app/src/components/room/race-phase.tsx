"use client";

import { type RoomSnapshot, toBigInt } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { useNow } from "@/hooks/use-now";
import { useSealedCaptain } from "@/hooks/use-sealed-captain";
import { usePrices } from "@/hooks/use-prices";
import { clock } from "@/lib/format";

import { Standings } from "./standings";

interface RacePhaseProps {
  room: RoomSnapshot;
  me: PublicKey | null;
}

/** Bags racing on live oracle prices until the final bell. */
export function RacePhase({ room, me }: RacePhaseProps) {
  const { account } = room;
  const now = useNow();
  const prices = usePrices(account.pack);
  const { slot: mySealedCaptain } = useSealedCaptain(room.id, me);
  const remaining = Number(toBigInt(account.endsAt)) - now;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex items-end gap-6 border-b border-line pb-6">
        <div>
          <p className="text-sm text-mute">Bags are live on oracle prices</p>
          <p className="font-display text-5xl font-black">
            {remaining > 0 ? "Racing to the final bell" : "Final bell. Scoring on-chain."}
          </p>
        </div>
        <p className="tabular ml-auto font-display text-7xl font-black text-gold">
          {clock(remaining)}
        </p>
      </section>
      <Standings room={account} me={me} prices={prices} mySealedCaptain={mySealedCaptain} />
      <p className="text-sm text-mute">
        Returns compare each token with its price at the opening bell. Prices update every second
        from the MagicBlock Pricing Oracle on the rollup. Live totals count every pick once:
        captains stay sealed until the final bell, when they are revealed and doubled.
      </p>
    </div>
  );
}
