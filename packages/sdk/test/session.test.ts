import { Keypair } from "@solana/web3.js";
import { describe, expect, it } from "vitest";

import { PROGRAM_ID, createSessionIx, decodeSessionToken, sessionTokenPda } from "../src";

describe("session keys", () => {
  const authority = Keypair.generate().publicKey;
  const sessionSigner = Keypair.generate().publicKey;

  it("encodes create_session_v2 with top-up, expiry and lamports", () => {
    const ix = createSessionIx({
      authority,
      sessionSigner,
      feePayer: authority,
      validUntil: 1_800_000_000,
      topUpLamports: 20_000_000n,
    });
    const view = new DataView(ix.data.buffer, ix.data.byteOffset, ix.data.byteLength);
    expect(ix.data.length).toBe(28);
    expect([ix.data[8], ix.data[9], ix.data[10], ix.data[19]]).toEqual([1, 1, 1, 1]);
    expect(view.getBigInt64(11, true)).toBe(1_800_000_000n);
    expect(view.getBigUint64(20, true)).toBe(20_000_000n);
    expect(ix.keys[0]!.pubkey.equals(sessionTokenPda(authority, sessionSigner))).toBe(true);
    expect(ix.keys[4]!.pubkey.equals(PROGRAM_ID)).toBe(true);
  });

  it("decodes a SessionTokenV2 account and rejects other data", () => {
    const data = new Uint8Array(8 + 32 * 4 + 8);
    data.set([178, 3, 85, 254, 13, 116, 128, 41]);
    data.set(authority.toBytes(), 8);
    data.set(PROGRAM_ID.toBytes(), 40);
    data.set(sessionSigner.toBytes(), 72);
    data.set(authority.toBytes(), 104);
    new DataView(data.buffer).setBigInt64(136, 1_800_000_000n, true);

    const token = decodeSessionToken(data)!;
    expect(token.authority.equals(authority)).toBe(true);
    expect(token.sessionSigner.equals(sessionSigner)).toBe(true);
    expect(token.validUntil).toBe(1_800_000_000);
    expect(decodeSessionToken(data.subarray(0, 100))).toBeNull();
    expect(decodeSessionToken(new Uint8Array(data.length))).toBeNull();
  });
});
