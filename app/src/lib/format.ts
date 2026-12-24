import { TOKEN_DECIMALS } from "./chain";

const usdFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Token base units to a dollar string, e.g. 20000000 → "$20". */
export function usd(units: bigint | number): string {
  return `$${usdFormat.format(Number(units) / 10 ** TOKEN_DECIMALS)}`;
}

/** Parts per million to a signed percentage, e.g. 12345 → "+1.23%". */
export function pct(ppm: number, digits = 2): string {
  const rounded = (ppm / 10_000).toFixed(digits);
  const value = Number(rounded);
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(digits)}%`;
}

/** Color class for a change in ppm, consistent with what `pct` displays. */
export function trend(ppm: number, digits = 2): "text-gain" | "text-loss" | "text-mute" {
  const value = Number((ppm / 10_000).toFixed(digits));
  return value > 0 ? "text-gain" : value < 0 ? "text-loss" : "text-mute";
}

/** Price with significant digits that suit its magnitude, using subscript zeros for tiny prices. */
export function price(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "–";
  if (value >= 1000) return `$${Math.round(value).toLocaleString("en-US")}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  if (value >= 0.01) return `$${value.toFixed(4)}`;
  // Rounded first, so that 0.0099999 carries over to 0.0100 instead of gaining a digit.
  const [digits, exponent] = value.toExponential(2).split("e-") as [string, string];
  const zeros = Number(exponent) - 1;
  const significant = digits.replace(".", "");
  if (zeros < 2) return `$0.0${significant}`;
  const subscript = String(zeros)
    .split("")
    .map((digit) => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)])
    .join("");
  return `$0.0${subscript}${significant}`;
}

export function shortKey(key: { toBase58(): string }): string {
  const text = key.toBase58();
  return `${text.slice(0, 4)}…${text.slice(-4)}`;
}

/** Usernames by wallet address: null for a wallet without one, missing while not read yet. */
export type Names = ReadonlyMap<string, string | null>;

export const NO_NAMES: Names = new Map();

/** The username of a wallet, or its short address. */
export const playerName = (wallet: { toBase58(): string }, names: Names) =>
  names.get(wallet.toBase58()) ?? shortKey(wallet);

/** Seconds as m:ss. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Length of a race in words, e.g. 120 → "2 min". */
export const duration = (seconds: number) =>
  seconds < 60 ? `${seconds} s` : `${seconds / 60} min`;

/** Time since a moment, e.g. 300 → "5 min ago". */
export function ago(seconds: number): string {
  if (seconds < 60) return "just now";
  if (seconds < 3_600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3_600)} h ago`;
  return `${Math.floor(seconds / 86_400)} d ago`;
}

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th"];

/** Place in a six-seat race, e.g. 2 → "2nd". */
export const ordinal = (place: number) => ORDINALS[place - 1] ?? `${place}th`;
