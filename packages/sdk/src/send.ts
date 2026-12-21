import {
  type Connection,
  type Signer,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";

const POLL_MS = 400;

/**
 * Sends instructions as one transaction on `connection` and waits until it is
 * confirmed. Solana and the rollup each need their own blockhash, so never mix
 * connections. The first signer pays fees.
 *
 * Confirmation polls signature status over HTTP rather than a websocket subscription,
 * which can drop silently and leave a caller waiting until the blockhash expires.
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
  const raw = transaction.serialize();
  const signature = await connection.sendRawTransaction(raw);

  for (;;) {
    const { value } = await connection.getSignatureStatuses([signature]);
    const status = value[0];
    if (status?.err) {
      throw new Error(`transaction ${signature} failed: ${JSON.stringify(status.err)}`);
    }
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return signature;
    }
    if ((await connection.getBlockHeight()) > lastValidBlockHeight) {
      throw new Error(`transaction ${signature} expired before it was confirmed`);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
