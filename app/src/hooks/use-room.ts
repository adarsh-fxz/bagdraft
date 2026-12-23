"use client";

import { type RoomSnapshot, type RoomStateName, roomPda, roomState, toBigInt } from "@bagdraft/sdk";
import { useCallback, useEffect, useRef, useState } from "react";

import { client as baseClient } from "@/lib/chain";
import { observeChainTime } from "@/lib/clock";
import { useRollup } from "@/lib/rollup";

const POLL_MS = 1_000;
/** Updates further apart than this say nothing about how fresh a timestamp is. */
const WATCHING_MS = 2_500;

const STATE_ORDER: readonly RoomStateName[] = [
  "open",
  "starting",
  "dealing",
  "dealt",
  "drafting",
  "live",
  "ended",
  "settled",
  "cancelled",
];

/** Rooms only move forward, so a lower number is a late answer. */
const progress = ({ account }: RoomSnapshot) =>
  STATE_ORDER.indexOf(roomState(account)) * 1_000 + account.pickNo * 10 + account.seatCount;

/** Most polls bring nothing new, and drawing the whole screen again for them costs frames. */
const isSame = (a: RoomSnapshot, b: RoomSnapshot) =>
  a.delegated === b.delegated && JSON.stringify(a.account) === JSON.stringify(b.account);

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
  const latest = useRef<{ room: RoomSnapshot; seenAt: number } | null>(null);
  const delegated = room?.delegated ?? false;

  const accept = useCallback((next: RoomSnapshot) => {
    setError(null);
    const previous = latest.current;
    if (previous && progress(next) < progress(previous.room)) return;
    const seenAt = Date.now();
    if (previous && seenAt - previous.seenAt < WATCHING_MS) {
      const turn = Number(toBigInt(next.account.turnStartedAt));
      if (turn !== Number(toBigInt(previous.room.account.turnStartedAt))) observeChainTime(turn);
    }
    const unchanged = previous !== null && isSame(previous.room, next);
    latest.current = { room: unchanged ? previous.room : next, seenAt };
    if (!unchanged) setRoom(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let loading = false;
    const client = rollupClient ?? baseClient;
    const refresh = async () => {
      if (loading) return;
      loading = true;
      try {
        const snapshot = await client.fetchRoom(id);
        if (cancelled) return;
        accept(snapshot);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        loading = false;
      }
    };
    void refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id, rollupClient, accept]);

  useEffect(() => {
    if (!delegated || !er || !rollupClient) return;
    const subscription = er.onAccountChange(
      roomPda(id),
      (info) => {
        const current = latest.current;
        if (current) accept({ ...current.room, account: rollupClient.decodeRoom(info.data) });
      },
      { commitment: "confirmed" },
    );
    return () => {
      void er.removeAccountChangeListener(subscription);
    };
  }, [id, delegated, er, rollupClient, accept]);

  return { room, error };
}
