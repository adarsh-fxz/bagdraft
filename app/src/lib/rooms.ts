import { toBigInt } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { client } from "./chain";
import { PlayerError } from "./errors";
import { ensureFunds } from "./funds";
import { sendAsOwner, useWallet } from "./wallet";

/** Share of the pot at the standard $20 buy-in, for copy on pages without a room. */
export const PRIZES = { winner: "$84", runnerUp: "$30" } as const;

export const MATCH_LENGTHS = [
  { seconds: 120, label: "2 min" },
  { seconds: 600, label: "10 min" },
  { seconds: 3_600, label: "1 hour" },
] as const;

export const QUICK_MATCH_SECONDS = MATCH_LENGTHS[0].seconds;

const OPEN_ATTEMPTS = 3;

/** The address that owns this player's seat and buy-in. */
function seatOwner(): PublicKey {
  const { player } = useWallet.getState();
  if (!player) throw new PlayerError("Still getting your key ready. Try again in a second.");
  return player.authority;
}

async function openedBy(roomId: bigint): Promise<PublicKey | null> {
  try {
    return (await client.fetchRoom(roomId)).account.creator;
  } catch {
    return null;
  }
}

/**
 * Opens a room with the player in the first seat, and with house bots in the rest if
 * `withBots`. Returns its id. Two players may ask for the same room number at once; the
 * slower one gets the next number.
 */
export async function openRoom(matchSeconds: number, withBots: boolean): Promise<bigint> {
  const owner = seatOwner();
  for (let attempt = 1; ; attempt++) {
    const config = await client.fetchConfig();
    const roomId = toBigInt(config.nextRoomId);
    if (attempt === 1) await ensureFunds(owner, toBigInt(config.buyIn));
    const instructions = [await client.createRoomIx({ creator: owner, config, matchSeconds })];
    if (withBots) {
      const { houseVault } = config;
      instructions.push(await client.fillWithBotsIx({ caller: owner, roomId, houseVault }));
    }
    try {
      await sendAsOwner(instructions);
      return roomId;
    } catch (cause) {
      const creator = await openedBy(roomId);
      // The room can be ours even though its confirmation got lost.
      if (creator?.equals(owner)) return roomId;
      if (!creator || attempt === OPEN_ATTEMPTS) throw cause;
    }
  }
}

/** Takes the next free seat in an open room. */
export async function joinRoom(roomId: bigint): Promise<void> {
  const owner = seatOwner();
  const config = await client.fetchConfig();
  await ensureFunds(owner, toBigInt(config.buyIn));
  await sendAsOwner([await client.joinRoomIx({ player: owner, roomId, mint: config.mint })]);
}

/** Seats house bots in every free seat. */
export async function fillWithBots(roomId: bigint): Promise<void> {
  const owner = seatOwner();
  const { houseVault } = await client.fetchConfig();
  await ensureFunds(owner, 0n);
  await sendAsOwner([await client.fillWithBotsIx({ caller: owner, roomId, houseVault })]);
}
