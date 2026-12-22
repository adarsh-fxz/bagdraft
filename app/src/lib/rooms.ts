import { roomPda, toBigInt } from "@bagdraft/sdk";
import type { PublicKey } from "@solana/web3.js";

import { baseConnection, client } from "./chain";
import { PlayerError } from "./errors";
import { ensureFunds } from "./funds";
import { type Player, sendAsOwner, useWallet } from "./wallet";

/** Share of the pot at the standard $20 buy-in, for copy on pages without a room. */
export const PRIZES = { winner: "$84", runnerUp: "$30" } as const;

/** Race lengths a host can choose, in seconds. The program accepts one to ten minutes. */
export const MATCH_LENGTHS = [60, 120, 300, 600] as const;

/** The race that "Play now" starts against bots. */
export const QUICK_MATCH_SECONDS = 60;

/** The length a new room starts with until its host picks another. */
export const ROOM_MATCH_SECONDS = 120;

/** Tries to get a room number. A guest signs unseen; a wallet asks its owner every time. */
const OPEN_ATTEMPTS = { guest: 10, wallet: 3 } as const;
/** Players who lost the same number wait up to this long, so that they do not clash again. */
const MAX_SPREAD_MS = 4_000;
/** Anchor's ConstraintSeeds: the room number in the transaction is no longer the next one. */
const NUMBER_GONE = /0x7d6\b|"Custom":2006\b/;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whoever is connected. Their `authority` owns the seat and pays the buy-in. */
function seatOwner(): Player {
  const { player } = useWallet.getState();
  if (!player) throw new PlayerError("Connect a wallet first.");
  return player;
}

/**
 * Who opened a room, or null while there is none. Read from Solana alone, which keeps the
 * creator of a room that has already left for the rollup.
 */
async function openedBy(roomId: bigint): Promise<PublicKey | null> {
  const info = await baseConnection.getAccountInfo(roomPda(roomId)).catch(() => null);
  return info && client.decodeRoom(info.data).creator;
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
 * transaction fills the other seats and starts the room. Rooms are numbered in order, so of
 * players who ask at the same moment one gets the number and the others try the next.
 */
export async function openRoom(matchSeconds: number, withBots: boolean): Promise<bigint> {
  const player = seatOwner();
  const owner = player.authority;
  // Funds take seconds to arrive, and a room number read before that would be long gone.
  await ensureFunds(owner, toBigInt((await client.fetchConfig()).buyIn));
  for (let attempt = 1; ; attempt++) {
    const config = await client.fetchConfig();
    const roomId = toBigInt(config.nextRoomId);
    const instructions = [await client.createRoomIx({ creator: owner, config, matchSeconds })];
    if (withBots) instructions.push(...(await startWithBots(owner, roomId, config.houseVault)));
    try {
      await sendAsOwner(instructions);
      return roomId;
    } catch (cause) {
      const creator = await openedBy(roomId);
      // The room can be ours even though its confirmation got lost.
      if (creator?.equals(owner)) return roomId;
      // One RPC node may refuse the number before another one shows the room that took it.
      const lost = creator !== null || NUMBER_GONE.test(String(cause));
      if (!lost || attempt === OPEN_ATTEMPTS[player.kind]) throw cause;
      await pause(Math.random() * Math.min(attempt * 1_000, MAX_SPREAD_MS));
    }
  }
}

/** Takes the next free seat in an open room. */
export async function joinRoom(roomId: bigint): Promise<void> {
  const owner = seatOwner().authority;
  const config = await client.fetchConfig();
  await ensureFunds(owner, toBigInt(config.buyIn));
  await sendAsOwner([await client.joinRoomIx({ player: owner, roomId, mint: config.mint })]);
}

/** Fills the free seats with house bots and starts the room. */
export async function fillWithBots(roomId: bigint): Promise<void> {
  const owner = seatOwner().authority;
  const { houseVault } = await client.fetchConfig();
  await ensureFunds(owner, 0n);
  await sendAsOwner(await startWithBots(owner, roomId, houseVault));
}
