/**
 * Runs `task` now and then every `everyMs`, but never while its last run still goes on. A
 * failed run is simply followed by the next one. Returns the function that stops it.
 */
export function repeat(task: () => Promise<void>, everyMs: number): () => void {
  let running = false;
  const run = () => {
    if (running) return;
    running = true;
    task()
      .catch(() => undefined)
      .finally(() => {
        running = false;
      });
  };
  run();
  const timer = setInterval(run, everyMs);
  return () => clearInterval(timer);
}
