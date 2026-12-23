"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SHOWN_MS = 2_000;

type Outcome = "copied" | "failed";

/** Copies text or a picture, and reports how it went for a moment afterwards. */
export function useCopy() {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const forget = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  useEffect(() => forget, []);

  const report = useCallback(async (write: () => Promise<void>) => {
    let result: Outcome = "copied";
    try {
      await write();
    } catch {
      result = "failed";
    }
    forget();
    setOutcome(result);
    timer.current = setTimeout(() => setOutcome(null), SHOWN_MS);
  }, []);

  const copy = useCallback(
    (text: string) => report(() => navigator.clipboard.writeText(text)),
    [report],
  );

  /** Safari allows this only during the click, so it gets the promise and not the picture. */
  const copyPicture = useCallback(
    (load: () => Promise<Blob>) =>
      report(async () => navigator.clipboard.write([new ClipboardItem({ "image/png": load() })])),
    [report],
  );

  return { copied: outcome === "copied", failed: outcome === "failed", copy, copyPicture };
}
