import {
  type Connection,
  type Signer,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";

/**
 * Sends instructions as one transaction on `connection` and waits for confirmation.
 * Solana and the rollup each need their own blockhash, so never mix connections.
 * The first signer pays fees.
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
  const signature = await connection.sendRawTransaction(transaction.serialize());
  const result = await connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight },
    "confirmed",
  );
  if (result.value.err) {
    throw new Error(`transaction ${signature} failed: ${JSON.stringify(result.value.err)}`);
  }
  return signature;
}
