import { describe, expect, it } from "vitest";

import { RateLimit } from "../src/lib/rate-limit";

describe("rate limit", () => {
  it("turns a key down until its oldest use is out of the window", () => {
    const limit = new RateLimit(2, 1_000);
    expect(limit.take("a", 0)).toBe(true);
    expect(limit.take("a", 400)).toBe(true);
    expect(limit.take("a", 999)).toBe(false);
    expect(limit.take("b", 999)).toBe(true);
    expect(limit.take("a", 1_000)).toBe(true);
    expect(limit.take("a", 1_001)).toBe(false);
  });

  it("does not count a use that was given back", () => {
    const limit = new RateLimit(1, 1_000);
    expect(limit.take("a", 0)).toBe(true);
    limit.giveBack("a");
    expect(limit.take("a", 1)).toBe(true);
    limit.giveBack("unknown");
    expect(limit.take("a", 2)).toBe(false);
  });
});
