"use client";

import { useCallback, useRef, useState } from "react";

import { PlayerError } from "@/lib/errors";

/**
 * Runs one player action at a time and tracks its progress and failure. `busy` holds
 * the name of the running action, so each button can show its own progress.
 */
export function useAction<Name extends string>() {
  const [busy, setBusy] = useState<Name | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = useCallback(async (name: Name, action: () => Promise<void>, failure: string) => {
    if (running.current) return;
    running.current = true;
    setBusy(name);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof PlayerError ? cause.message : failure);
    } finally {
      running.current = false;
      setBusy(null);
    }
  }, []);

  return { busy, error, run };
}
