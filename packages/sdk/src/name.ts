/** Usernames: one per wallet, for good. The rules mirror `programs/bagdraft/src/logic.rs`. */

export const MIN_NAME_LENGTH = 3;
export const MAX_NAME_LENGTH = 12;

const RESERVED = new Set(["you", "guest", "bagdraft"]);

/** Why the program would refuse a username. */
export type NameIssue = "characters" | "short" | "long" | "reserved";

/** What is wrong with a username, or null if the program would accept it. */
export function nameIssue(name: string): NameIssue | null {
  if (/[^a-z0-9_]/.test(name)) return "characters";
  if (name.length < MIN_NAME_LENGTH) return "short";
  if (name.length > MAX_NAME_LENGTH) return "long";
  return name.startsWith("bot") || RESERVED.has(name) ? "reserved" : null;
}
