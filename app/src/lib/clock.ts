/** Room updates arrive within a second or two, so a larger gap is this device's clock. */
const TOLERANCE_SECONDS = 3;

let skew = 0;

/** Compares this device's clock with a chain timestamp that was written just now. */
export function observeChainTime(stampedAt: number): void {
  const difference = Date.now() / 1000 - stampedAt;
  skew = Math.abs(difference) > TOLERANCE_SECONDS ? difference - 0.5 : 0;
}

/** Unix seconds on the chain's clock, which runs the pick clock and the bells. */
export const chainNow = () => Date.now() / 1000 - skew;
