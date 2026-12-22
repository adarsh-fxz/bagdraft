import { MEDLEY, MEDLEY_SECONDS, type Note } from "./carols";

/** Notes are queued this far ahead, enough for the slow timers of a background tab. */
const LOOKAHEAD_SECONDS = 2.5;
const PUMP_MS = 300;
const SILENT = 0.0001;
const FADE_IN_SECONDS = 1.2;
const FADE_OUT_SECONDS = 0.18;
/** Gain at full volume. The slider is squared, so its lower half stays gentle. */
const MAX_GAIN = 2;

const gainFor = (volume: number) => Math.max(SILENT, MAX_GAIN * (volume / 100) ** 2);

interface Overtone {
  ratio: number;
  gain: number;
  seconds: number;
}

/** A soft bell: the tone, a quiet octave and a brief shimmer. */
const BELL: readonly Overtone[] = [
  { ratio: 1, gain: 0.17, seconds: 1.3 },
  { ratio: 2, gain: 0.05, seconds: 0.6 },
  { ratio: 4.02, gain: 0.014, seconds: 0.18 },
];

/**
 * Plays the carol medley in time with a race. Everyone in a room starts from the same
 * position, and the medley loops for races longer than two minutes.
 */
export class RaceMusic {
  private readonly output: GainNode;
  private readonly nodes: AudioNode[];
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Audio-clock time at which the current pass of the medley began. */
  private passStart = 0;
  private next = 0;

  constructor(
    private readonly context: AudioContext,
    volume: number,
  ) {
    const output = context.createGain();
    const tone = context.createBiquadFilter();
    const echo = context.createDelay(1);
    const feedback = context.createGain();
    tone.type = "lowpass";
    tone.frequency.value = 3600;
    echo.delayTime.value = 0.31;
    feedback.gain.value = 0.22;
    output.connect(tone).connect(context.destination);
    tone.connect(echo).connect(feedback).connect(echo);
    feedback.connect(context.destination);
    this.output = output;
    this.nodes = [output, tone, echo, feedback];

    const now = context.currentTime;
    output.gain.setValueAtTime(SILENT, now);
    output.gain.linearRampToValueAtTime(gainFor(volume), now + FADE_IN_SECONDS);
  }

  /** Starts `elapsed` seconds into the race. */
  start(elapsed: number): void {
    const position = Math.max(0, elapsed) % MEDLEY_SECONDS;
    this.passStart = this.context.currentTime + 0.06 - position;
    this.next = MEDLEY.findIndex((note) => note.at >= position);
    if (this.next === -1) this.startPass(this.passStart + MEDLEY_SECONDS);
    this.pump();
    this.timer = setInterval(() => this.pump(), PUMP_MS);
  }

  setVolume(volume: number): void {
    this.output.gain.setTargetAtTime(gainFor(volume), this.context.currentTime, 0.08);
  }

  /** Fades out and releases the audio nodes. */
  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const now = this.context.currentTime;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(SILENT, now, FADE_OUT_SECONDS);
    setTimeout(() => this.nodes.forEach((node) => node.disconnect()), 1_500);
  }

  private startPass(at: number): void {
    this.passStart = at;
    this.next = 0;
  }

  private pump(): void {
    const { currentTime } = this.context;
    const horizon = currentTime + LOOKAHEAD_SECONDS;
    for (;;) {
      if (this.next >= MEDLEY.length) this.startPass(this.passStart + MEDLEY_SECONDS);
      const note = MEDLEY[this.next]!;
      const at = this.passStart + note.at;
      if (at >= horizon) return;
      this.next++;
      // Notes missed while the timer slept are skipped, not played in a burst.
      if (at > currentTime - 0.1) this.ring(note, Math.max(currentTime, at));
    }
  }

  private ring(note: Note, at: number): void {
    const frequency = 440 * 2 ** ((note.midi - 69) / 12);
    if (note.bass) {
      const seconds = Math.max(0.7, note.seconds * 1.1);
      this.tone({ ratio: 1, gain: 0.2, seconds }, frequency, note.velocity, at, 0.03, "triangle");
      return;
    }
    for (const partial of BELL) this.tone(partial, frequency, note.velocity, at, 0.004, "sine");
  }

  private tone(
    partial: Overtone,
    frequency: number,
    velocity: number,
    at: number,
    attack: number,
    wave: OscillatorType,
  ): void {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const end = at + partial.seconds;
    oscillator.type = wave;
    oscillator.frequency.value = frequency * partial.ratio;
    gain.gain.setValueAtTime(SILENT, at);
    gain.gain.exponentialRampToValueAtTime(partial.gain * velocity, at + attack);
    gain.gain.exponentialRampToValueAtTime(SILENT, end);
    oscillator.connect(gain).connect(this.output);
    oscillator.start(at);
    oscillator.stop(end + 0.02);
  }
}
