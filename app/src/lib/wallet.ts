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
import { PlayerError } from "./errors";
import { SOL_NEEDS, requestFunds } from "./funds";
import { useRollup } from "./rollup";
import {
  accountKey,
  connectWallet,
  disconnectWallet,
  findWallet,
  onAccountLeft,
  sendWithWallet,
} from "./standard-wallet";

/** How long one wallet approval lets the session key draft. */
export const SESSION_SECONDS = 60 * 60;
/** SOL moved to the session key so it can pay for the room steps it drives. */
const SESSION_TOP_UP = BigInt(0.01 * LAMPORTS_PER_SOL);
/**
 * A stored session is reused only while it can still see a whole draft through, with some
 * time in the lobby. After the draft the player has nothing left to sign.
 */
const SESSION_MARGIN_SECONDS = 6 * 60;

const BURNER_KEY = "bagdraft.player-key";
/** Holds the name of the connected wallet, or `GUEST`, so that a reload keeps it. */
const CONNECTED_KEY = "bagdraft.wallet";
const GUEST = "guest";
/** A wallet that takes longer than this to come back has to be connected again. */
const RESTORE_MS = 3_000;
const sessionStorageKey = (authority: PublicKey) => `bagdraft.session.${authority.toBase58()}`;

/**
 * Whoever is playing. `authority` owns the seat and the buy-in. `signer` signs rollup
 * transactions and room steps without popups: the guest wallet's own key, or a session key
 * the player's wallet approved for an hour.
 */
export interface Player {
  kind: "guest" | "wallet";
  authority: PublicKey;
  signer: Keypair;
  sessionToken: PublicKey | null;
  /** Unix seconds when the session key stops working; null for the guest wallet. */
  sessionEnds: number | null;
}

interface Linked {
  wallet: Wallet;
  account: WalletAccount;
}

interface WalletState {
  /**
   * The key this browser keeps. It always exists, because reading a room takes a signed
   * rollup sign-in, but it plays only once the guest wallet is connected.
   */
  burner: Keypair | null;
  linked: Linked | null;
  /** Null until the player connects the guest wallet or their own. */
  player: Player | null;
  /** False until a connection from an earlier visit had its chance to come back. */
  ready: boolean;
  /** Progress of connecting a wallet. */
  status: string | null;
  error: string | null;
  /** Restores the browser's key and the last connection. Call from an effect. */
  load: () => void;
  /** Connects the guest wallet. It is the same one every time in this browser. */
  playAsGuest: () => void;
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

const guestPlayer = (burner: Keypair): Player => ({
  kind: "guest",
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

/** Funds the wallet if needed, then has it approve a session key for an hour. */
async function openSession({ wallet, account }: Linked): Promise<Player> {
  const authority = accountKey(account);
  if ((await baseConnection.getBalance(authority)) < SOL_NEEDS.session.floor) {
    useWallet.setState({ status: "Sending test funds to your wallet…" });
    await requestFunds(authority, "session");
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

let stopWatching: (() => void) | null = null;

/** Disconnects here too when the player disconnects or switches inside the wallet. */
function watch({ wallet, account }: Linked): void {
  stopWatching?.();
  stopWatching = onAccountLeft(wallet, account, () => useWallet.getState().disconnect());
}

export const useWallet = create<WalletState>((set, get) => ({
  burner: null,
  linked: null,
  player: null,
  ready: false,
  status: null,
  error: null,

  load: () => {
    if (get().burner) return;
    const burner = loadBurner();
    set({ burner });
    void useRollup.getState().connect(burner);
    const tooLong = new Promise<void>((resolve) => setTimeout(resolve, RESTORE_MS));
    restored = Promise.race([restore(), tooLong]).then(() => set({ ready: true }));
  },

  playAsGuest: () => {
    get().load();
    const { burner } = get();
    if (!burner) return;
    window.localStorage.setItem(CONNECTED_KEY, GUEST);
    set({ player: guestPlayer(burner), status: null, error: null });
  },

  connect: async (wallet) => {
    set({ status: `Waiting for ${wallet.name}…`, error: null });
    try {
      const account = await connectWallet(wallet);
      if (!account) throw new Error("No Solana account in this wallet.");
      const linked = { wallet, account };
      const player = (await storedSession(accountKey(account))) ?? (await openSession(linked));
      // The player may have started a game as a guest while the wallet was waiting.
      if (get().player) {
        set({ status: null });
        return;
      }
      window.localStorage.setItem(CONNECTED_KEY, wallet.name);
      set({ linked, player, status: null });
      watch(linked);
    } catch (cause) {
      set({ status: null, error: get().player ? null : describe(cause) });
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
    const { linked } = get();
    window.localStorage.removeItem(CONNECTED_KEY);
    stopWatching?.();
    stopWatching = null;
    if (linked) void disconnectWallet(linked.wallet);
    set({ linked: null, player: null, error: null });
  },
}));

let restored: Promise<void> = Promise.resolve();

/**
 * Brings back the last connection without popups: the guest wallet, or a wallet that still
 * trusts the site and has time left in its session.
 */
async function restore(): Promise<void> {
  const name = window.localStorage.getItem(CONNECTED_KEY);
  if (!name) return;
  if (name === GUEST) {
    useWallet.getState().playAsGuest();
    return;
  }
  try {
    const wallet = await findWallet(name);
    const account = wallet && (await connectWallet(wallet, true));
    const player = account && (await storedSession(accountKey(account)));
    if (!wallet || !account || !player || useWallet.getState().player) return;
    const linked = { wallet, account };
    useWallet.setState({ linked, player });
    watch(linked);
  } catch {
    // Connecting again takes one click.
  }
}

/** Whoever is connected, once the last connection had its chance to come back. */
export async function connectedPlayer(): Promise<Player | null> {
  useWallet.getState().load();
  await restored;
  return useWallet.getState().player;
}

/** Sends instructions that the seat owner must sign: the guest key, or a wallet popup. */
export function sendAsOwner(instructions: TransactionInstruction[]): Promise<string> {
  const { player, linked } = useWallet.getState();
  if (!player) return Promise.reject(new PlayerError("Connect a wallet first."));
  if (player.kind === "guest") return sendBase(instructions, player.signer);
  if (!linked) return Promise.reject(new Error("Link your wallet again."));
  return sendWithWallet(linked.wallet, linked.account, instructions);
}

/** True when the player can sign rollup transactions right now. */
export const sessionLive = (player: Player, now = nowSeconds()) =>
  player.sessionEnds === null || player.sessionEnds > now;

/** Signer accounts for a pick or a captain seal: direct for the guest wallet, else via session. */
export const actingAs = (player: Player) => ({
  signer: player.signer.publicKey,
  player: player.authority,
  sessionToken: player.sessionToken,
});
