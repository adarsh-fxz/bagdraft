import { toBigInt } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { client } from "./chain";
import { PlayerError } from "./errors";
import { ensureFunds } from "./funds";
import { sendAsOwner, useWallet } from "./wallet";

/** Share of the pot at the standard $20 buy-in, for copy on pages without a room. */
export const PRIZES = { winner: "$84", runnerUp: "$30" } as const;

/** Race lengths a host can choose, in seconds. The program accepts one to ten minutes. */
export const MATCH_LENGTHS = [60, 120, 300, 600] as const;

/** The race that "Play now" starts against bots. */
export const QUICK_MATCH_SECONDS = 60;

/** The length a new room starts with until its host picks another. */
export const ROOM_MATCH_SECONDS = 120;

const OPEN_ATTEMPTS = 3;

/** The address that owns this player's seat and buy-in. */
function seatOwner(): PublicKey {
  const { player } = useWallet.getState();
  if (!player) throw new PlayerError("Connect a wallet first.");
  return player.authority;
}

async function openedBy(roomId: bigint): Promise<PublicKey | null> {
  try {
    return (await client.fetchRoom(roomId)).account.creator;
  } catch {
    return null;
  }
}

/** Seats house bots in every free seat and hands the full room to the rollup. */
async function startWithBots(owner: PublicKey, roomId: bigint, houseVault: PublicKey) {
  return Promise.all([
    client.fillWithBotsIx({ caller: owner, roomId, houseVault }),
    client.startRoomIx({ payer: owner, roomId }),
  ]);
}

/**
 * Opens a room with the player in the first seat and returns its id. With `withBots` the same
 * transaction fills the other seats and starts the room. Two players may ask for the same
 * room number at once; the slower one gets the next number.
 */
export async function openRoom(matchSeconds: number, withBots: boolean): Promise<bigint> {
  const owner = seatOwner();
  for (let attempt = 1; ; attempt++) {
    const config = await client.fetchConfig();
    const roomId = toBigInt(config.nextRoomId);
    if (attempt === 1) await ensureFunds(owner, toBigInt(config.buyIn));
    const instructions = [await client.createRoomIx({ creator: owner, config, matchSeconds })];
    if (withBots) instructions.push(...(await startWithBots(owner, roomId, config.houseVault)));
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

/** Fills the free seats with house bots and starts the room. */
export async function fillWithBots(roomId: bigint): Promise<void> {
  const owner = seatOwner();
  const { houseVault } = await client.fetchConfig();
  await ensureFunds(owner, 0n);
  await sendAsOwner(await startWithBots(owner, roomId, houseVault));
}
