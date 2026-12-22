"use client";

import { create } from "zustand";

const STORAGE_KEY = "bagdraft.sound";

interface SoundSettings {
  /** Master switch for effects and music. */
  on: boolean;
  music: boolean;
  /** Music volume from 0 to 100. */
  volume: number;
}

interface SoundState extends SoundSettings {
  /** The shared audio context. Browsers allow one only after the player's first gesture. */
  context: AudioContext | null;
  toggleSound: () => void;
  toggleMusic: () => void;
  setVolume: (volume: number) => void;
}

const DEFAULTS: SoundSettings = { on: true, music: true, volume: 50 };

export const useSound = create<SoundState>((set, get) => {
  const change = (next: Partial<SoundSettings>) => {
    set(next);
    const { on, music, volume } = get();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ on, music, volume }));
    } catch {
      // Private windows may refuse storage; the setting still applies to this visit.
    }
  };
  return {
    ...DEFAULTS,
    context: null,
    toggleSound: () => change({ on: !get().on }),
    toggleMusic: () => {
      const audible = get().on && get().music;
      change(audible ? { music: false } : { on: true, music: true });
    },
    setVolume: (volume) => change({ volume }),
  };
});

function restore(): void {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as unknown;
    if (saved && typeof saved === "object") useSound.setState({ ...DEFAULTS, ...saved });
  } catch {
    // A corrupt setting falls back to the defaults.
  }
}

/** Restores the saved settings and opens audio on the first gesture. Returns a cleanup. */
export function setUpSound(): () => void {
  restore();
  const unlock = () => {
    const context = useSound.getState().context ?? new AudioContext();
    void context.resume();
    useSound.setState({ context });
  };
  const options = { once: true, passive: true } as const;
  window.addEventListener("pointerdown", unlock, options);
  window.addEventListener("keydown", unlock, options);
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}
