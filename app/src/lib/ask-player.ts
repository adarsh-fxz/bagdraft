"use client";

import { create } from "zustand";

import { type Player, connectedPlayer, useWallet } from "./wallet";

/** Whether the connect dialog is open. */
export const useAskingPlayer = create<{ asking: boolean }>(() => ({ asking: false }));

let answer: ((player: Player | null) => void) | null = null;

/**
 * The connected player. If there is none, asks for the guest wallet or a personal one and
 * waits; null means the player closed the dialog.
 */
export async function askForPlayer(): Promise<Player | null> {
  const player = await connectedPlayer();
  if (player) return player;
  return new Promise((resolve) => {
    answer?.(null);
    answer = resolve;
    useWallet.setState({ error: null });
    useAskingPlayer.setState({ asking: true });
  });
}

/** Closes the dialog and hands `player` to whoever asked. */
export function answerWith(player: Player | null): void {
  useAskingPlayer.setState({ asking: false });
  if (!player) useWallet.setState({ error: null });
  answer?.(player);
  answer = null;
}
