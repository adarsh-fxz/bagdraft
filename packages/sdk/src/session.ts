import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";

import { PROGRAM_ID } from "./constants";

/**
 * MagicBlock's session-keys program (gum). A wallet signs one `create_session_v2`
 * transaction, after which a throwaway key may sign picks and captain seals for it
 * until the session expires. Only SessionTokenV2 is used.
 */
export const SESSION_PROGRAM_ID = new PublicKey("KeyspM2ssCJbqUhQ4k7sveSiY4WjnYsrXkC8oDbwde5");

/** The program rejects sessions longer than a week. */
export const SESSION_MAX_SECONDS = 7 * 24 * 60 * 60;

/** Anchor discriminators: sha256("global:create_session_v2") and ("account:SessionTokenV2"). */
const CREATE_SESSION_V2 = Uint8Array.from([223, 233, 108, 7, 65, 194, 235, 38]);
const SESSION_TOKEN_V2 = Uint8Array.from([178, 3, 85, 254, 13, 116, 128, 41]);

const text = new TextEncoder();

export function sessionTokenPda(
  authority: PublicKey,
  sessionSigner: PublicKey,
  targetProgram = PROGRAM_ID,
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [
      text.encode("session_token_v2"),
      targetProgram.toBytes(),
      sessionSigner.toBytes(),
      authority.toBytes(),
    ],
    SESSION_PROGRAM_ID,
  )[0];
}

/**
 * Base layer. Lets `sessionSigner` act for `authority` in BAGDRAFT until `validUntil`
 * (unix seconds), and moves `topUpLamports` from the fee payer to the session key so it
 * can pay for the room steps it drives. `authority`, `sessionSigner` and `feePayer` all sign.
 */
export function createSessionIx(args: {
  authority: PublicKey;
  sessionSigner: PublicKey;
  feePayer: PublicKey;
  validUntil: number;
  topUpLamports: bigint;
}): TransactionInstruction {
  // Borsh: Option<bool> top_up, Option<i64> valid_until, Option<u64> lamports.
  const data = new Uint8Array(8 + 2 + 9 + 9);
  const view = new DataView(data.buffer);
  data.set(CREATE_SESSION_V2, 0);
  data.set([1, 1], 8);
  data[10] = 1;
  view.setBigInt64(11, BigInt(args.validUntil), true);
  data[19] = 1;
  view.setBigUint64(20, args.topUpLamports, true);

  return new TransactionInstruction({
    programId: SESSION_PROGRAM_ID,
    keys: [
      {
        pubkey: sessionTokenPda(args.authority, args.sessionSigner),
        isSigner: false,
        isWritable: true,
      },
      { pubkey: args.sessionSigner, isSigner: true, isWritable: true },
      { pubkey: args.feePayer, isSigner: true, isWritable: true },
      { pubkey: args.authority, isSigner: true, isWritable: false },
      { pubkey: PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(data),
  });
}

export interface SessionTokenAccount {
  authority: PublicKey;
  targetProgram: PublicKey;
  sessionSigner: PublicKey;
  feePayer: PublicKey;
  /** Unix seconds. */
  validUntil: number;
}

/** Decodes a SessionTokenV2 account, or returns null if the data is not one. */
export function decodeSessionToken(data: Uint8Array): SessionTokenAccount | null {
  if (data.length < 8 + 32 * 4 + 8) return null;
  if (!SESSION_TOKEN_V2.every((byte, i) => data[i] === byte)) return null;
  const key = (offset: number) => new PublicKey(data.subarray(offset, offset + 32));
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    authority: key(8),
    targetProgram: key(40),
    sessionSigner: key(72),
    feePayer: key(104),
    validUntil: Number(view.getBigInt64(136, true)),
  };
}
