import { useSound } from "./store";

interface Tone {
  frequency: number;
  /** Seconds after the effect starts. */
  at: number;
  length: number;
  volume: number;
  wave?: OscillatorType;
  /** Frequency to glide to by the end of the tone. */
  glideTo?: number;
}

const bellStrike = (at: number, length: number): Tone[] => [
  { frequency: 523, at, length, volume: 0.12 },
  { frequency: 1318, at, length: length * 0.7, volume: 0.04 },
];

/** Every sound effect as a few sine tones, so the game ships no audio files. */
const EFFECTS = {
  tick: [{ frequency: 2093, at: 0, length: 0.1, volume: 0.022 }],
  hurry: [
    { frequency: 1568, at: 0, length: 0.1, volume: 0.05 },
    { frequency: 2093, at: 0.08, length: 0.12, volume: 0.04 },
  ],
  rivalPick: [{ frequency: 880, at: 0, length: 0.1, volume: 0.03 }],
  myPick: [
    { frequency: 784, at: 0, length: 0.2, volume: 0.07 },
    { frequency: 1175, at: 0.08, length: 0.35, volume: 0.07 },
  ],
  clink: [
    { frequency: 2637, at: 0, length: 0.28, volume: 0.035 },
    { frequency: 4186, at: 0, length: 0.16, volume: 0.018 },
    { frequency: 6100, at: 0, length: 0.07, volume: 0.008 },
  ],
  tink: [
    { frequency: 3136, at: 0, length: 0.14, volume: 0.014 },
    { frequency: 5274, at: 0, length: 0.07, volume: 0.006 },
  ],
  lid: [{ frequency: 140, at: 0, length: 0.14, volume: 0.13, wave: "triangle", glideTo: 60 }],
  wrap: [{ frequency: 330, at: 0, length: 0.12, volume: 0.08, wave: "triangle", glideTo: 220 }],
  deal: [
    { frequency: 1046, at: 0, length: 0.2, volume: 0.04 },
    { frequency: 1318, at: 0.08, length: 0.2, volume: 0.04 },
    { frequency: 1568, at: 0.16, length: 0.3, volume: 0.04 },
  ],
  bell: [...bellStrike(0, 1.6), ...bellStrike(0.55, 1.6), ...bellStrike(1.1, 2)],
  toss: [{ frequency: 500, at: 0, length: 0.2, volume: 0.04, glideTo: 1000 }],
  pop: [
    { frequency: 520, at: 0, length: 0.11, volume: 0.09, wave: "triangle", glideTo: 150 },
    { frequency: 3520, at: 0.02, length: 0.3, volume: 0.008 },
  ],
  cheer: [
    { frequency: 784, at: 0, length: 0.3, volume: 0.06 },
    { frequency: 988, at: 0.12, length: 0.3, volume: 0.06 },
    { frequency: 1175, at: 0.24, length: 0.35, volume: 0.06 },
    { frequency: 1568, at: 0.4, length: 1.1, volume: 0.07 },
    { frequency: 1976, at: 0.4, length: 0.9, volume: 0.03 },
  ],
  splat: [{ frequency: 180, at: 0, length: 0.12, volume: 0.12, wave: "triangle", glideTo: 70 }],
} satisfies Record<string, Tone[]>;

export type Effect = keyof typeof EFFECTS;

/** Plays an effect if sound is on and the browser has allowed audio. */
export function playEffect(effect: Effect): void {
  const { on, context } = useSound.getState();
  if (!on || !context || document.hidden) return;
  const now = context.currentTime;
  const tones: Tone[] = EFFECTS[effect];
  for (const tone of tones) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = now + tone.at;
    const end = start + tone.length;
    oscillator.type = tone.wave ?? "sine";
    oscillator.frequency.setValueAtTime(tone.frequency, start);
    if (tone.glideTo) oscillator.frequency.exponentialRampToValueAtTime(tone.glideTo, end);
    gain.gain.setValueAtTime(tone.volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end);
  }
}
