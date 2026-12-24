/** A failure whose message is written for the player and can be shown as it is. */
export class PlayerError extends Error {}

/** Whether the player turned a request down in their wallet. */
export const isDeclined = (cause: unknown) =>
  cause instanceof Error && /reject|cancel|denied/i.test(cause.message);
