/**
 * Allows every key `limit` uses within `windowMs`. It counts in the memory of one server, so
 * it slows a script down but is no hard guarantee.
 */
export class RateLimit {
  private readonly uses = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Records a use, or returns false when `key` has none left. */
  take(key: string, now = Date.now()): boolean {
    this.forgetBefore(now - this.windowMs);
    const uses = this.uses.get(key) ?? [];
    if (uses.length >= this.limit) return false;
    this.uses.set(key, [...uses, now]);
    return true;
  }

  /** Takes back the last use of `key`, for something that did not happen after all. */
  giveBack(key: string): void {
    const uses = this.uses.get(key)?.slice(0, -1) ?? [];
    if (uses.length > 0) this.uses.set(key, uses);
    else this.uses.delete(key);
  }

  private forgetBefore(time: number): void {
    for (const [key, uses] of this.uses) {
      const recent = uses.filter((use) => use > time);
      if (recent.length === 0) this.uses.delete(key);
      else if (recent.length < uses.length) this.uses.set(key, recent);
    }
  }
}
