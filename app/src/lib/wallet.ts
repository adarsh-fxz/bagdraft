"use client";

import { createSessionIx, decodeSessionToken, sessionTokenPda } from "@bagdraft/sdk";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  type PublicKey,
  type TransactionInstruction,
} from "@solana/web3.js";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import { create } from "zustand";

import { baseConnection, sendBase } from "./chain";
import { useRollup } from "./rollup";
import {
  accountKey,
  connectWallet,
  disconnectWallet,
  findWallet,
  sendWithWallet,
} from "./standard-wallet";

/** How long one wallet approval lets the session key draft. */
export const SESSION_SECONDS = 60 * 60;
/** SOL moved to the session key so it can pay for the room steps it drives. */
const SESSION_TOP_UP = BigInt(0.01 * LAMPORTS_PER_SOL);
/** A stored session is reused only while at least this much of it is left. */
const SESSION_MARGIN_SECONDS = 2 * 60;
/** Below this the wallet is topped up from the faucet before opening a session. */
const WALLET_SOL_FLOOR = 0.02 * LAMPORTS_PER_SOL;

const BURNER_KEY = "bagdraft.player-key";
const WALLET_KEY = "bagdraft.wallet";
const sessionStorageKey = (authority: PublicKey) => `bagdraft.session.${authority.toBase58()}`;

/**
 * Whoever is playing. `authority` owns the seat and the buy-in. `signer` signs rollup
 * transactions and room steps without popups: the in-browser key itself, or a session
 * key the wallet approved for an hour.
 */
export interface Player {
  kind: "browser" | "wallet";
  authority: PublicKey;
  signer: Keypair;
  sessionToken: PublicKey | null;
  /** Unix seconds when the session key stops working; null for the in-browser key. */
  sessionEnds: number | null;
}

interface Linked {
  wallet: Wallet;
  account: WalletAccount;
}

interface WalletState {
  /** The in-browser key. It always exists and signs the rollup sign-in challenge. */
  burner: Keypair | null;
  linked: Linked | null;
  player: Player | null;
  /** Progress of linking a wallet, shown in place of the wallet chip's actions. */
  status: string | null;
  error: string | null;
  /** Restores the in-browser key and any linked wallet. Call from an effect. */
  load: () => void;
  /** Links a wallet and opens a session; one or two approvals in the wallet. */
  connect: (wallet: Wallet) => Promise<void>;
  /** Opens a fresh session for the linked wallet. */
  renew: () => Promise<void>;
  disconnect: () => void;
}

function loadBurner(): Keypair {
  const stored = window.localStorage.getItem(BURNER_KEY);
  if (stored) {
    try {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(stored) as number[]));
    } catch {
      // A corrupt key is replaced below.
    }
  }
  const keypair = Keypair.generate();
  window.localStorage.setItem(BURNER_KEY, JSON.stringify(Array.from(keypair.secretKey)));
  return keypair;
}

const browserPlayer = (burner: Keypair): Player => ({
  kind: "browser",
  authority: burner.publicKey,
  signer: burner,
  sessionToken: null,
  sessionEnds: null,
});

const walletPlayer = (authority: PublicKey, session: Keypair, sessionEnds: number): Player => ({
  kind: "wallet",
  authority,
  signer: session,
  sessionToken: sessionTokenPda(authority, session.publicKey),
  sessionEnds,
});

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** A stored session key for `authority`, if its token is on chain and has time left. */
async function storedSession(authority: PublicKey): Promise<Player | null> {
  try {
    const raw = window.localStorage.getItem(sessionStorageKey(authority));
    if (!raw) return null;
    const session = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
    const info = await baseConnection.getAccountInfo(sessionTokenPda(authority, session.publicKey));
    const token = info && decodeSessionToken(info.data);
    if (!token || !token.authority.equals(authority)) return null;
    if (token.validUntil - nowSeconds() < SESSION_MARGIN_SECONDS) return null;
    return walletPlayer(authority, session, token.validUntil);
  } catch {
    return null;
  }
}

async function fundFromFaucet(address: PublicKey): Promise<void> {
  const response = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address: address.toBase58() }),
  });
  // 409 means the wallet already holds enough.
  if (!response.ok && response.status !== 409) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "The faucet is unavailable.");
  }
}

/** Funds the wallet if needed, then has it approve a session key for an hour. */
async function openSession({ wallet, account }: Linked): Promise<Player> {
  const authority = accountKey(account);
  if ((await baseConnection.getBalance(authority)) < WALLET_SOL_FLOOR) {
    useWallet.setState({ status: "Sending test funds to your wallet…" });
    await fundFromFaucet(authority);
  }

  useWallet.setState({ status: `Approve the 1-hour session in ${wallet.name}…` });
  const session = Keypair.generate();
  const sessionEnds = nowSeconds() + SESSION_SECONDS;
  const instruction = createSessionIx({
    authority,
    sessionSigner: session.publicKey,
    feePayer: authority,
    validUntil: sessionEnds,
    topUpLamports: SESSION_TOP_UP,
  });
  await sendWithWallet(wallet, account, [instruction], [session]);
  window.localStorage.setItem(
    sessionStorageKey(authority),
    JSON.stringify(Array.from(session.secretKey)),
  );
  return walletPlayer(authority, session, sessionEnds);
}

const describe = (cause: unknown) =>
  cause instanceof Error && /reject|cancel|denied/i.test(cause.message)
    ? "Wallet request declined."
    : "Could not link the wallet. Try again.";

export const useWallet = create<WalletState>((set, get) => ({
  burner: null,
  linked: null,
  player: null,
  status: null,
  error: null,

  load: () => {
    if (get().burner) return;
    const burner = loadBurner();
    set({ burner, player: browserPlayer(burner) });
    void useRollup.getState().connect(burner);
    void restore();
  },

  connect: async (wallet) => {
    set({ status: `Waiting for ${wallet.name}…`, error: null });
    try {
      const account = await connectWallet(wallet);
      if (!account) throw new Error("No Solana account in this wallet.");
      const linked = { wallet, account };
      const player = (await storedSession(accountKey(account))) ?? (await openSession(linked));
      window.localStorage.setItem(WALLET_KEY, wallet.name);
      set({ linked, player, status: null });
    } catch (cause) {
      set({ status: null, error: describe(cause) });
    }
  },

  renew: async () => {
    const { linked } = get();
    if (!linked) return;
    set({ error: null });
    try {
      set({ player: await openSession(linked), status: null });
    } catch (cause) {
      set({ status: null, error: describe(cause) });
    }
  },

  disconnect: () => {
    const { linked, burner } = get();
    window.localStorage.removeItem(WALLET_KEY);
    if (linked) void disconnectWallet(linked.wallet);
    set({ linked: null, player: burner ? browserPlayer(burner) : null, error: null });
  },
}));

/** Re-links the last wallet without popups if it still trusts the site and its session is live. */
async function restore(): Promise<void> {
  const name = window.localStorage.getItem(WALLET_KEY);
  if (!name) return;
  try {
    const wallet = await findWallet(name);
    const account = wallet && (await connectWallet(wallet, true));
    const player = account && (await storedSession(accountKey(account)));
    if (wallet && account && player) useWallet.setState({ linked: { wallet, account }, player });
  } catch {
    // Stay on the in-browser key; linking again takes one click.
  }
}

/** Sends instructions that the seat owner must sign: the in-browser key, or a wallet popup. */
export function sendAsOwner(instructions: TransactionInstruction[]): Promise<string> {
  const { player, linked } = useWallet.getState();
  if (!player) return Promise.reject(new Error("Still loading your key."));
  if (player.kind === "browser") return sendBase(instructions, player.signer);
  if (!linked) return Promise.reject(new Error("Link your wallet again."));
  return sendWithWallet(linked.wallet, linked.account, instructions);
}

/** True when the player can sign rollup transactions right now. */
export const sessionLive = (player: Player, now = nowSeconds()) =>
  player.sessionEnds === null || player.sessionEnds > now;

/** Signer accounts for a pick or a captain seal: direct for the in-browser key, else via session. */
export const actingAs = (player: Player) => ({
  signer: player.signer.publicKey,
  player: player.authority,
  sessionToken: player.sessionToken,
});
