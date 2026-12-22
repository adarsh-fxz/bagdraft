import {
  DELEGATION_PROGRAM_ID,
  PROGRAM_ID,
  type RoomAccount,
  type RoomStateName,
  roomPda,
  roomState,
  toBigInt,
} from "@bagdraft/sdk";

import { FIRST_ROOM, baseConnection, client } from "./chain";

const MAX_ROOMS = 12;

export interface Listing {
  id: bigint;
  /** A room on the rollup is drafting or racing; Solana only sees that it left. */
  state: RoomStateName | "playing";
  /** While the room plays, this is how it left Solana: seats and race length, no draft. */
  account: RoomAccount;
}

/** The newest rooms, newest first. */
export async function fetchRecentRooms(): Promise<Listing[]> {
  const { nextRoomId } = await client.fetchConfig();
  const newest = toBigInt(nextRoomId) - 1n;
  const count = Math.min(MAX_ROOMS, Number(newest - FIRST_ROOM + 1n));
  const ids = Array.from({ length: count }, (_, index) => newest - BigInt(index));
  const infos = await baseConnection.getMultipleAccountsInfo(ids.map((id) => roomPda(id)));
  return ids.flatMap((id, index): Listing[] => {
    const info = infos[index];
    const playing = info?.owner.equals(DELEGATION_PROGRAM_ID) ?? false;
    if (!info || !(playing || info.owner.equals(PROGRAM_ID))) return [];
    const account = client.decodeRoom(info.data);
    return [{ id, state: playing ? "playing" : roomState(account), account }];
  });
}
