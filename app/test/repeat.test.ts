import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { repeat } from "../src/lib/repeat";

/** What moves a room forward must not depend on the room changing: a stuck room does not. */
describe("a repeated task", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("runs at once, and again and again after failures", async () => {
    const task = vi.fn().mockRejectedValue(new Error("not yet"));
    const stop = repeat(task, 1_000);
    expect(task).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3_500);
    expect(task).toHaveBeenCalledTimes(4);
    stop();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(task).toHaveBeenCalledTimes(4);
  });

  it("never runs twice at the same time", async () => {
    const slow = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 2_500)));
    const stop = repeat(slow, 1_000);
    await vi.advanceTimersByTimeAsync(2_400);
    expect(slow).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(700);
    expect(slow).toHaveBeenCalledTimes(2);
    stop();
  });
});
