"use client";

import {
  DELEGATION_PROGRAM_ID,
  PROGRAM_ID,
  type RoomAccount,
  type RoomStateName,
  roomPda,
  roomState,
  toBigInt,
} from "@bagdraft/sdk";
import { useEffect, useState } from "react";

import { baseConnection, client } from "@/lib/chain";

const POLL_MS = 4_000;
const MAX_ROOMS = 12;

export interface Listing {
  id: bigint;
  /** A room on the rollup is drafting or racing; Solana only sees that it left. */
  state: RoomStateName | "playing";
  /** Null while the room is on the rollup. */
  account: RoomAccount | null;
}

async function fetchRecentRooms(): Promise<Listing[]> {
  const { nextRoomId } = await client.fetchConfig();
  const newest = toBigInt(nextRoomId) - 1n;
  const count = Math.min(MAX_ROOMS, Number(newest + 1n));
  const ids = Array.from({ length: count }, (_, index) => newest - BigInt(index));
  const infos = await baseConnection.getMultipleAccountsInfo(ids.map((id) => roomPda(id)));
  return ids.flatMap((id, index): Listing[] => {
    const info = infos[index];
    if (info?.owner.equals(DELEGATION_PROGRAM_ID)) return [{ id, state: "playing", account: null }];
    if (!info?.owner.equals(PROGRAM_ID)) return [];
    try {
      const account = client.decodeRoom(info.data);
      return [{ id, state: roomState(account), account }];
    } catch {
      // Rooms from an earlier account layout are not listed.
      return [];
    }
  });
}

/** The newest rooms, kept fresh while the page is visible. */
export function useRecentRooms() {
  const [rooms, setRooms] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const next = await fetchRecentRooms();
        if (cancelled) return;
        setRooms(next);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return { rooms, failed };
}
