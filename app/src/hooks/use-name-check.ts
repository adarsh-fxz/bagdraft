"use client";

import { type NameIssue, nameIssue } from "@bagdraft/sdk";
import { useEffect, useState } from "react";

import { client } from "@/lib/chain";

/** Long enough that a name is looked up once and not at every letter. */
const TYPING_MS = 350;
const RETRY_MS = 2_000;

export type NameCheck = NameIssue | "checking" | "free" | "taken" | "offline";

/** Whether `name` can still be claimed. The rules are checked at once, the rest on Solana. */
export function useNameCheck(name: string): NameCheck {
  const [answer, setAnswer] = useState<{ name: string; check: NameCheck } | null>(null);
  const issue = nameIssue(name);

  useEffect(() => {
    if (issue) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      let check: NameCheck;
      try {
        check = (await client.isNameTaken(name)) ? "taken" : "free";
      } catch {
        check = "offline";
      }
      if (cancelled) return;
      setAnswer({ name, check });
      if (check === "offline") timer = setTimeout(ask, RETRY_MS);
    };
    timer = setTimeout(ask, TYPING_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, issue]);

  return issue ?? (answer?.name === name ? answer.check : "checking");
}
