"use client";

import { confirmSignature } from "@bagdraft/sdk";
import {
  SolanaSignTransaction,
  type SolanaSignTransactionFeature,
} from "@solana/wallet-standard-features";
import { type Keypair, PublicKey, Transaction, type TransactionInstruction } from "@solana/web3.js";
import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import {
  StandardConnect,
  type StandardConnectFeature,
  StandardDisconnect,
  type StandardDisconnectFeature,
  StandardEvents,
  type StandardEventsFeature,
} from "@wallet-standard/features";

import { baseConnection } from "./chain";

const DEVNET = "solana:devnet";

/** Phantom, Backpack, Solflare or any wallet that can connect and sign Solana transactions. */
function isUsable(wallet: Wallet): boolean {
  return StandardConnect in wallet.features && SolanaSignTransaction in wallet.features;
}

/** Wallets installed in this browser. They register asynchronously; see `onWalletsChanged`. */
export function installedWallets(): readonly Wallet[] {
  return getWallets().get().filter(isUsable);
}

export function onWalletsChanged(listener: () => void): () => void {
  const wallets = getWallets();
  const offRegister = wallets.on("register", listener);
  const offUnregister = wallets.on("unregister", listener);
  return () => {
    offRegister();
    offUnregister();
  };
}

/** Finds an installed wallet by name, waiting briefly for one that registers late. */
export function findWallet(name: string, timeoutMs = 2_000): Promise<Wallet | null> {
  const match = () => installedWallets().find((wallet) => wallet.name === name) ?? null;
  const found = match();
  if (found) return Promise.resolve(found);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      off();
      resolve(null);
    }, timeoutMs);
    const off = onWalletsChanged(() => {
      const late = match();
      if (!late) return;
      clearTimeout(timer);
      off();
      resolve(late);
    });
  });
}

export const accountKey = (account: WalletAccount) => new PublicKey(account.publicKey);

/** Asks the wallet for an account that can sign. `silent` succeeds only if already trusted. */
export async function connectWallet(wallet: Wallet, silent = false): Promise<WalletAccount | null> {
  const { connect } = (wallet.features as StandardConnectFeature)[StandardConnect];
  const { accounts } = await connect({ silent });
  return accounts.find((account) => account.features.includes(SolanaSignTransaction)) ?? null;
}

export async function disconnectWallet(wallet: Wallet): Promise<void> {
  const feature = (wallet.features as Partial<StandardDisconnectFeature>)[StandardDisconnect];
  await feature?.disconnect().catch(() => undefined);
}

/** Calls `listener` once the wallet stops sharing `account`, such as after a switch. */
export function onAccountLeft(
  wallet: Wallet,
  account: WalletAccount,
  listener: () => void,
): () => void {
  const feature = (wallet.features as Partial<StandardEventsFeature>)[StandardEvents];
  const off = feature?.on("change", ({ accounts }) => {
    if (accounts && !accounts.some(({ address }) => address === account.address)) listener();
  });
  return off ?? (() => undefined);
}

/**
 * Has the wallet sign `instructions` as fee payer, adds `cosigners` (such as a new session
 * key), sends to Solana and waits for confirmation. The wallet signs first because it may
 * add instructions of its own, which the cosigners must then sign over.
 */
export async function sendWithWallet(
  wallet: Wallet,
  account: WalletAccount,
  instructions: TransactionInstruction[],
  cosigners: Keypair[] = [],
): Promise<string> {
  const { blockhash, lastValidBlockHeight } = await baseConnection.getLatestBlockhash();
  const unsigned = new Transaction({
    feePayer: accountKey(account),
    blockhash,
    lastValidBlockHeight,
  }).add(...instructions);

  const { signTransaction } = (wallet.features as SolanaSignTransactionFeature)[
    SolanaSignTransaction
  ];
  const [output] = await signTransaction({
    account,
    transaction: unsigned.serialize({ requireAllSignatures: false, verifySignatures: false }),
    ...(account.chains.includes(DEVNET) ? { chain: DEVNET } : {}),
  });
  if (!output) throw new Error("The wallet returned no signed transaction.");

  const signed = Transaction.from(output.signedTransaction);
  if (cosigners.length > 0) signed.partialSign(...cosigners);
  const signature = await baseConnection.sendRawTransaction(signed.serialize());
  return confirmSignature(baseConnection, signature, lastValidBlockHeight);
}
