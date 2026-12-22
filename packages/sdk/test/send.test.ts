import type { Connection } from "@solana/web3.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendSigned } from "../src";

const LAST_VALID = 100;
const TRANSACTION = new Uint8Array([1, 2, 3]);

type Status = { err: unknown; confirmationStatus: string } | null;

/** A connection whose signature status and block height depend on the seconds passed. */
function network(statusAt: (seconds: number) => Status, heightAt = (_seconds: number) => 1) {
  const start = Date.now();
  const seconds = () => (Date.now() - start) / 1000;
  const sendRawTransaction = vi.fn(async (_raw: Uint8Array) => "signature");
  const connection = {
    sendRawTransaction,
    getSignatureStatuses: async () => ({ value: [statusAt(seconds())] }),
    getBlockHeight: async () => heightAt(seconds()),
  } as unknown as Connection;
  return { connection, sendRawTransaction };
}

const confirmed: Status = { err: null, confirmationStatus: "confirmed" };

describe("sending a signed transaction", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("sends once when the network confirms it promptly", async () => {
    const { connection, sendRawTransaction } = network((s) => (s >= 1 ? confirmed : null));
    const sent = sendSigned(connection, TRANSACTION, LAST_VALID);
    await vi.runAllTimersAsync();
    await expect(sent).resolves.toBe("signature");
    expect(sendRawTransaction).toHaveBeenCalledTimes(1);
  });

  it("repeats the same transaction while the network has not seen it", async () => {
    const { connection, sendRawTransaction } = network((s) => (s >= 7 ? confirmed : null));
    const sent = sendSigned(connection, TRANSACTION, LAST_VALID);
    await vi.runAllTimersAsync();
    await expect(sent).resolves.toBe("signature");
    expect(sendRawTransaction.mock.calls.length).toBeGreaterThanOrEqual(3);
    for (const [raw] of sendRawTransaction.mock.calls) expect(raw).toBe(TRANSACTION);
  });

  it("does not repeat a transaction that is waiting for its confirmation", async () => {
    const processed: Status = { err: null, confirmationStatus: "processed" };
    const { connection, sendRawTransaction } = network((s) => (s >= 9 ? confirmed : processed));
    const sent = sendSigned(connection, TRANSACTION, LAST_VALID);
    await vi.runAllTimersAsync();
    await sent;
    expect(sendRawTransaction).toHaveBeenCalledTimes(1);
  });

  it("reports a failed transaction", async () => {
    const { connection } = network(() => ({ err: { Custom: 1 }, confirmationStatus: "confirmed" }));
    await expect(sendSigned(connection, TRANSACTION, LAST_VALID)).rejects.toThrow("failed");
  });

  it("gives up once the blockhash has expired", async () => {
    const { connection } = network(
      () => null,
      (s) => (s > 10 ? LAST_VALID + 1 : LAST_VALID),
    );
    const sent = sendSigned(connection, TRANSACTION, LAST_VALID);
    const outcome = expect(sent).rejects.toThrow("expired");
    await vi.runAllTimersAsync();
    await outcome;
  });
});
