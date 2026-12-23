/** Everything is drawn at least this often, if the screen and the device allow it. */
const SMOOTH_MS = 1000 / 60;
/** Refreshes looked at together before the pace may change. */
const WINDOW = 45;
/** Windows after which an older estimate of the screen's refresh rate is forgotten. */
const MEMORY = 8;
/** Share of late frames that is too much, and the share that leaves room for more. */
const TOO_LATE = 0.1;
const HARDLY_LATE = 0.03;
/** Good windows in a row before frames are drawn more often. */
const GOOD_WINDOWS = 2;
/** Bad windows in a row before the device counts as overloaded; loading a page causes one. */
const BAD_WINDOWS = 3;
/** Refreshes this far apart are no screen's own pace: the device may need relief. */
const SLOW_REFRESH_MS = 24;
/** Some browsers round the time to a whole millisecond. */
const ROUNDING_MS = 1.5;
/** After a faster pace has failed it is tried again this much later, then twice that. */
const RETRY_MS = 20_000;
/** Longer pauses, such as a hidden tab, say nothing about how fast the device is. */
const PAUSE_MS = 250;

/**
 * Decides which screen refreshes get a new frame. Motion looks smooth when frames are
 * evenly spaced, so it draws on every refresh, or on every second, and so on, but never in
 * a mixed rhythm. Fast screens start near 60 frames a second and get more while something
 * moves and the device keeps up.
 */
export class Pacer {
  /** Milliseconds between two refreshes of this screen. */
  refresh = SMOOTH_MS;
  /** Set when the device cannot keep an even pace of its own; the owner resets it. */
  overloaded = false;

  /** The same as `refresh`, but free of rounding: the mean of all undisturbed refreshes. */
  private exact = SMOOTH_MS;
  private every = 1;
  private lastTick: number | null = null;
  private lastFrame: number | null = null;
  private gaps: number[] = [];
  private readonly estimates: number[] = [];
  private frames = 0;
  private late = 0;
  private goodWindows = 0;
  private badWindows = 0;
  private retryAt = 0;
  private retryAfter = RETRY_MS;

  /** Refreshes per frame that come closest to 60 frames a second without falling below. */
  private get relaxed(): number {
    return Math.max(1, Math.floor(SMOOTH_MS / this.refresh + 0.1));
  }

  /** Call after the loop has been stopped, so that the pause does not count. */
  restart(): void {
    this.lastTick = this.lastFrame = null;
    this.startWindow();
  }

  /**
   * Call on every refresh. Returns the milliseconds that the next frame has to cover, or
   * null if this refresh is skipped. `busy` asks for as many frames as the device can draw.
   */
  tick(now: number, busy: boolean): number | null {
    if (this.lastTick !== null) {
      const gap = now - this.lastTick;
      if (gap > PAUSE_MS) this.restart();
      else if (gap > 0) this.gaps.push(gap);
    }
    this.lastTick = now;
    if (this.lastFrame === null) {
      this.lastFrame = now;
      return this.refresh;
    }

    const every = busy ? Math.min(this.every, this.relaxed) : this.relaxed;
    const elapsed = now - this.lastFrame;
    // Half a refresh of tolerance: a refresh that the browser skipped still counts.
    if (elapsed < (every - 0.5) * this.refresh) return null;
    this.lastFrame = now;
    this.frames++;
    if (elapsed > (every + 0.5) * this.refresh) this.late++;
    if (this.gaps.length >= WINDOW) this.review(now, busy);
    // Frames appear exactly on refreshes, so rounded times would make motion tremble.
    const even = Math.max(1, Math.round(elapsed / this.exact)) * this.exact;
    return Math.abs(elapsed - even) < ROUNDING_MS ? even : elapsed;
  }

  private startWindow(): void {
    this.gaps = [];
    this.frames = this.late = 0;
  }

  private review(now: number, busy: boolean): void {
    const sorted = [...this.gaps].sort((a, b) => a - b);
    this.estimates.push(sorted[Math.floor(sorted.length * 0.2)]!);
    if (this.estimates.length > MEMORY) this.estimates.shift();
    const known = this.refresh;
    this.refresh = Math.min(...this.estimates);
    const clean = sorted.filter((gap) => Math.abs(gap - this.refresh) < ROUNDING_MS);
    if (clean.length > 0) this.exact = clean.reduce((sum, gap) => sum + gap, 0) / clean.length;
    const lateShare = this.late / this.frames;
    this.startWindow();
    // The frames were judged against another refresh rate; start over with the new one.
    if (Math.abs(this.refresh - known) > known * 0.1) {
      this.every = this.relaxed;
      this.goodWindows = 0;
      return;
    }

    if (lateShare > TOO_LATE && busy && this.every < this.relaxed) {
      this.goodWindows = 0;
      this.every++;
      this.retryAt = now + this.retryAfter;
      this.retryAfter *= 2;
      return;
    }
    if (lateShare > TOO_LATE || this.refresh > SLOW_REFRESH_MS) {
      this.goodWindows = 0;
      if (++this.badWindows < BAD_WINDOWS) return;
      this.badWindows = 0;
      this.overloaded = true;
      return;
    }
    this.badWindows = 0;
    if (busy && lateShare < HARDLY_LATE && this.every > 1 && now >= this.retryAt) {
      if (++this.goodWindows < GOOD_WINDOWS) return;
      this.goodWindows = 0;
      this.every--;
    }
  }
}
