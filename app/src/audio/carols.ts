/**
 * Two minutes of music as data: four public-domain carols that play back to back and
 * loop. Melodies are strings of notes ("e2" is an E lasting two steps, "-4" a rest).
 */
export interface Note {
  /** Seconds from the start of the medley. */
  at: number;
  midi: number;
  seconds: number;
  velocity: number;
  bass: boolean;
}

export const MEDLEY_SECONDS = 120;

const CAROLS = [
  { title: "Jingle Bells", from: 0 },
  { title: "Deck the Halls", from: 32 },
  { title: "We Wish You", from: 65 },
  { title: "Carol of the Bells", from: 90 },
] as const;

export function carolAt(seconds: number): string {
  const position = seconds % MEDLEY_SECONDS;
  return CAROLS.filter((carol) => position >= carol.from).at(-1)!.title;
}

const SEMITONE: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** Chords as semitones above middle C. Lower case is minor. */
const CHORD: Record<string, readonly [number, number, number]> = {
  C: [0, 4, 7],
  D: [2, 6, 9],
  E: [4, 8, 11],
  F: [5, 9, 12],
  G: [7, 11, 14],
  a: [9, 12, 16],
  e: [4, 7, 11],
};

const JINGLE = "e2e2e4e2e2e4e2g2c3d1e8f2f2f3f1f2e2e2e1e1";
const HALLS = "g3f1e2d2c2d2e2c2";
const HALLS_ANSWER = "d1e1f1d1e3d1c2B2c4";
const WISH = "G2c2c1d1c1B1A2A2A2d2d1e1d1c1B2G2G2e2e1f1e1d1c2A2G1G1A2d2B2c4";
const WISH_VERSE = "G2c2c2c2B4B2c2B2A2G4d2e2d2c2g2G2G1G1A2d2B2c4";
const BELLS = "c2B1c1A2";
const BELLS_HIGH = "e2d1e1c2";

function compose(): Note[] {
  const notes: Note[] = [];

  const melody = (score: string, at: number, step: number, velocity: number) => {
    let time = at;
    for (const [, name, sharp, octaveUp, steps] of score.matchAll(/([a-gA-G-])(#?)('?)(\d+)/g)) {
      const seconds = Number(steps) * step;
      if (name !== "-") {
        const lower = name!.toLowerCase();
        const midi =
          (name === lower ? 72 : 60) + SEMITONE[lower]! + (sharp ? 1 : 0) + (octaveUp ? 12 : 0);
        notes.push({ at: time, midi, seconds, velocity, bass: false });
      }
      time += seconds;
    }
  };

  /** A bass note on the first beat of each chord, then its other tones on `beats`. */
  const chords = (
    score: string,
    at: number,
    step: number,
    stepsPerChord: number,
    velocity: number,
    beats: readonly number[] = [1, 2, 3],
  ) => {
    score.split(" ").forEach((name, index) => {
      const chord = CHORD[name]!;
      const start = at + index * stepsPerChord * step;
      const root = chord[0] > 8 ? chord[0] - 12 : chord[0];
      notes.push({
        at: start,
        midi: 48 + root,
        seconds: stepsPerChord * step,
        velocity,
        bass: true,
      });
      beats.forEach((beat, position) => {
        const tone = chord[(position + 1) % 3]!;
        notes.push({
          at: start + beat * step,
          midi: 60 + (tone > 11 ? tone - 12 : tone),
          seconds: step,
          velocity: velocity * 0.5,
          bass: false,
        });
      });
    });
  };

  const waltz = [2, 4] as const;

  melody(`${JINGLE}e2d2d2e2d4g4${JINGLE}g2g2f2d2c8`, 0, 0.25, 0.9);
  chords("C C C C C C C C F F C C D D G G C C C C C C C C F F C C G G C C", 0, 0.25, 4, 0.5);

  melody(
    `${(HALLS + HALLS_ANSWER).repeat(2)}d3e1f2d2e3f1g2d2e1f#1g2a1b1c'2b2a2g4${HALLS}a1a1a1a1g3f1e2d2c4`,
    32,
    0.25,
    0.85,
  );
  chords("C C C C G C G C C C C C G C G C G G C G e a G G C C C C F C G C", 32, 0.25, 4, 0.5);

  melody(WISH + WISH_VERSE, 65.5, 0.25, 0.9);
  chords("C", 64.5, 0.25, 6, 0.5, waltz);
  chords("C F D G E a G C C G D G C C G C", 66, 0.25, 6, 0.5, waltz);

  const step = 30 / 162;
  const bar = 6 * step;
  melody(BELLS.repeat(12), 90, step, 0.8);
  melody(BELLS_HIGH.repeat(8), 90 + 12 * bar, step, 0.9);
  melody(BELLS.repeat(4), 90 + 16 * bar, step, 0.5);
  melody(`${BELLS.repeat(6)}a6`, 90 + 20 * bar, step, 1);
  melody(BELLS_HIGH.repeat(6), 90 + 20 * bar, step, 0.6);
  chords("a G F E a G F E a G F E a G F E a G F E a E a", 90 + 4 * bar, step, 6, 0.55, waltz);

  return notes.sort((a, b) => a.at - b.at);
}

export const MEDLEY: readonly Note[] = compose();
