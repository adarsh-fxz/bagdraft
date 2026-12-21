import { type RoomAccount, isBot } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { shortKey } from "@/lib/format";

/** Display name of a seat: "You", "Bot 2", or a short wallet address. */
export function seatLabel(room: RoomAccount, seat: number, me: PublicKey | null): string {
  if (isBot(room, seat)) {
    let ordinal = 0;
    for (let index = 0; index <= seat; index++) if (isBot(room, index)) ordinal++;
    return `Bot ${ordinal}`;
  }
  const owner = room.seats[seat]!;
  return me && owner.equals(me) ? "You" : shortKey(owner);
}
