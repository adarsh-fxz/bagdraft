"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import { answerWith, useAskingPlayer } from "@/lib/ask-player";
import { useWallet } from "@/lib/wallet";

import { ConnectOptions } from "./connect-options";

/** Asks for a wallet when someone wants to play without one. Lives once in the layout. */
export function ConnectDialog() {
  const asking = useAskingPlayer((state) => state.asking);
  const player = useWallet((state) => state.player);
  const playAsGuest = useWallet((state) => state.playAsGuest);
  const dialog = useRef<HTMLDialogElement>(null);

  // A layout effect, so that a busy scene cannot delay the answer to a click.
  useLayoutEffect(() => {
    if (asking) dialog.current?.showModal();
    else dialog.current?.close();
  }, [asking]);

  useEffect(() => {
    if (asking && player) answerWith(player);
  }, [asking, player]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="connect-title"
      onClose={() => {
        // Escape closes it; an answer has already set `asking` to false.
        if (useAskingPlayer.getState().asking) answerWith(null);
      }}
      onClick={(event) => {
        // The content fills the dialog, so only its backdrop is hit directly.
        if (event.target === event.currentTarget) answerWith(null);
      }}
      className="m-auto w-96 max-w-[calc(100vw-2rem)] rounded-2xl bg-board text-chalk shadow-panel ring-1 ring-line backdrop:bg-navy/75"
    >
      {asking && (
        <div className="p-6">
          <h2 id="connect-title" className="font-display text-2xl font-extrabold">
            Connect to play
          </h2>
          <ConnectOptions onGuest={playAsGuest} />
          <button
            type="button"
            onClick={() => answerWith(null)}
            className="mt-5 text-sm text-mute underline decoration-line underline-offset-4 hover:text-chalk"
          >
            Not now
          </button>
        </div>
      )}
    </dialog>
  );
}
