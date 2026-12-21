"use client";

import { type RoomSnapshot, roomPda } from "@bagdraft/sdk";
import { useEffect, useState } from "react";

import { client as baseClient } from "@/lib/chain";
import { useRollup } from "@/lib/rollup";

const POLL_MS = 1_000;

/**
 * Live room state from whichever layer owns it. Polls, and while the room is on the
 * rollup also subscribes to it, so picks show up as soon as they land. Rollup reads
 * wait for the player's key to sign in to the TEE.
 */
export function useRoom(id: bigint) {
  const rollupClient = useRollup((state) => state.client);
  const er = useRollup((state) => state.er);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const delegated = room?.delegated ?? false;

  useEffect(() => {
    let cancelled = false;
    const client = rollupClient ?? baseClient;
    const refresh = async () => {
      try {
        const snapshot = await client.fetchRoom(id);
        if (!cancelled) {
          setRoom(snapshot);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
      }
    };
    void refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id, rollupClient]);

  useEffect(() => {
    if (!delegated || !er || !rollupClient) return;
    const subscription = er.onAccountChange(
      roomPda(id),
      (info) => {
        setRoom((previous) =>
          previous ? { ...previous, account: rollupClient.decodeRoom(info.data) } : previous,
        );
      },
      { commitment: "confirmed" },
    );
    return () => {
      void er.removeAccountChangeListener(subscription);
    };
  }, [id, delegated, er, rollupClient]);

  return { room, error };
}
