import {
  type Connection,
  type Signer,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";

const POLL_MS = 400;
/** A transaction that is still unseen after this long was probably dropped on the way. */
const RESEND_MS = 2_000;

/**
 * Sends instructions as one transaction on `connection` and waits until it is
 * confirmed. Solana and the rollup each need their own blockhash, so never mix
 * connections. The first signer pays fees.
 */
export async function sendInstructions(
  connection: Connection,
  instructions: TransactionInstruction[],
  signers: Signer[],
): Promise<string> {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  const transaction = new Transaction({
    feePayer: signers[0]!.publicKey,
    blockhash,
    lastValidBlockHeight,
  }).add(...instructions);
  transaction.sign(...signers);
  return sendSigned(connection, transaction.serialize(), lastValidBlockHeight);
}

/**
 * Sends a signed transaction until it is confirmed, or throws once it fails or its
 * blockhash expires. Repeating it is safe: a signature is only ever processed once.
 *
 * Confirmation polls signature status over HTTP rather than a websocket subscription,
 * which can drop silently and leave a caller waiting until the blockhash expires.
 */
export async function sendSigned(
  connection: Connection,
  transaction: Uint8Array,
  lastValidBlockHeight: number,
): Promise<string> {
  const signature = await connection.sendRawTransaction(transaction);
  let sentAt = Date.now();
  let expired = false;
  for (;;) {
    const { value } = await connection.getSignatureStatuses([signature]);
    const status = value[0];
    if (status?.err) {
      throw new Error(`transaction ${signature} failed: ${JSON.stringify(status.err)}`);
    }
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return signature;
    }
    if (expired) throw new Error(`transaction ${signature} expired before it was confirmed`);
    if (!status && Date.now() - sentAt >= RESEND_MS) {
      // After expiry the status is read once more, as the last block may have included it.
      expired = (await connection.getBlockHeight()) > lastValidBlockHeight;
      if (!expired) {
        await connection
          .sendRawTransaction(transaction, { skipPreflight: true })
          .catch(() => undefined);
      }
      sentAt = Date.now();
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
