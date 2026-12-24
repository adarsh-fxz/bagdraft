"use client";

import { MAX_NAME_LENGTH } from "@bagdraft/sdk";
import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { type NameCheck, useNameCheck } from "@/hooks/use-name-check";
import { claimName } from "@/lib/name-book";
import type { Player } from "@/lib/wallet";

const RULES = "3 to 12 letters, numbers or underscores.";

const HINTS: Record<NameCheck, (name: string) => string> = {
  short: () => RULES,
  long: () => RULES,
  characters: () => "Use only a to z, 0 to 9 and underscores.",
  reserved: (name) => `${name} is reserved. Try another name.`,
  checking: (name) => `Checking ${name}…`,
  taken: (name) => `${name} is taken. Try another name.`,
  offline: () => "Solana is not answering. Trying again…",
  free: (name) => `${name} is free.`,
};

const REFUSED: readonly NameCheck[] = ["characters", "reserved", "taken"];

interface UsernameFormProps {
  player: Player;
  walletName: string;
}

/** Lets a connected wallet pick its one username. */
export function UsernameForm({ player, walletName }: UsernameFormProps) {
  const [name, setName] = useState("");
  const check = useNameCheck(name);
  const { busy, error, run } = useAction<"claim">();
  const field = useId();
  const hint = useId();
  const free = check === "free";
  const refused = REFUSED.includes(check);

  const claim = (event: FormEvent) => {
    event.preventDefault();
    if (!free) return;
    void run("claim", () => claimName(player, name), "That did not go through. Try again.");
  };

  return (
    <form onSubmit={claim} className="mt-5 border-t border-line pt-4">
      <label htmlFor={field} className="text-base font-bold">
        Pick your username
      </label>
      <p className="mt-1 text-pretty text-mute">
        Other players see it instead of your address. You cannot change it later.
      </p>
      <input
        id={field}
        value={name}
        onChange={(event) => setName(event.target.value.trim().toLowerCase())}
        maxLength={MAX_NAME_LENGTH}
        readOnly={busy !== null}
        placeholder="santa_24"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={hint}
        aria-invalid={refused}
        // Phones zoom in on a field whose text is smaller than 16 pixels.
        className="mt-3 h-11 w-full rounded-xl bg-navy px-4 text-[16px] font-semibold caret-gold ring-1 ring-line placeholder:font-normal placeholder:text-mute"
      />
      <p
        id={hint}
        aria-live="polite"
        className={`mt-2 ${refused ? "text-loss" : free ? "text-gain" : "text-mute"}`}
      >
        {HINTS[check](name)}
      </p>
      <Button
        type="submit"
        size="sm"
        disabled={!free || busy !== null}
        className="mt-3 w-full px-2!"
      >
        {busy ? `Approve it in ${walletName}…` : free ? `Claim ${name}` : "Claim username"}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-loss">
          {error}
        </p>
      )}
    </form>
  );
}
