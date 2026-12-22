import { Keypair, PublicKey } from "@solana/web3.js";
import type { Wallet } from "@wallet-standard/base";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/rollup", () => ({
  useRollup: { getState: () => ({ connect: () => Promise.resolve() }) },
}));

const connectWallet = vi.fn();
vi.mock("../src/lib/standard-wallet", () => ({
  accountKey: ({ publicKey }: { publicKey: Uint8Array }) => new PublicKey(publicKey),
  connectWallet,
  disconnectWallet: () => Promise.resolve(),
  findWallet: () => Promise.resolve(null),
  onAccountLeft: () => () => undefined,
}));

const stored = new Map<string, string>();
vi.stubGlobal("window", {
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  },
});

/** The page as it is after a reload: fresh modules, the same storage. */
async function openPage() {
  vi.resetModules();
  const { connectedPlayer, useWallet } = await import("../src/lib/wallet");
  const { answerWith, askForPlayer, useAskingPlayer } = await import("../src/lib/ask-player");
  return { connectedPlayer, useWallet, answerWith, askForPlayer, useAskingPlayer };
}

beforeEach(() => stored.clear());

describe("connecting", () => {
  it("starts with nobody connected, even for a browser that has played before", async () => {
    stored.set("bagdraft.player-key", JSON.stringify([...Keypair.generate().secretKey]));
    const { connectedPlayer, useWallet } = await openPage();
    expect(await connectedPlayer()).toBeNull();
    expect(useWallet.getState().ready).toBe(true);
    expect(useWallet.getState().burner).not.toBeNull();
  });

  it("keeps the guest wallet over a reload until the player disconnects", async () => {
    const first = await openPage();
    first.useWallet.getState().playAsGuest();
    const address = first.useWallet.getState().player!.authority.toBase58();

    const second = await openPage();
    expect((await second.connectedPlayer())!.authority.toBase58()).toBe(address);
    second.useWallet.getState().disconnect();
    expect(second.useWallet.getState().player).toBeNull();

    const third = await openPage();
    expect(await third.connectedPlayer()).toBeNull();
    third.useWallet.getState().playAsGuest();
    expect(third.useWallet.getState().player!.authority.toBase58()).toBe(address);
  });
});

describe("a wallet that does not answer", () => {
  const wallet = { name: "Slow Wallet" } as Wallet;

  it("does not hold up the guest wallet, or complain once a guest is playing", async () => {
    const { useWallet } = await openPage();
    let decline = (_: Error) => {};
    connectWallet.mockReturnValueOnce(new Promise((_, reject) => (decline = reject)));
    const connecting = useWallet.getState().connect(wallet);
    expect(useWallet.getState().status).toContain("Slow Wallet");

    useWallet.getState().playAsGuest();
    expect(useWallet.getState().status).toBeNull();
    decline(new Error("User rejected the request."));
    await connecting;
    expect(useWallet.getState().player!.kind).toBe("guest");
    expect(useWallet.getState().error).toBeNull();
  });

  it("says so when the player declines", async () => {
    const { useWallet } = await openPage();
    connectWallet.mockRejectedValueOnce(new Error("User rejected the request."));
    await useWallet.getState().connect(wallet);
    expect(useWallet.getState().player).toBeNull();
    expect(useWallet.getState().error).toBe("Wallet request declined.");
  });
});

describe("asking for a wallet before a game", () => {
  it("does not ask someone who is connected", async () => {
    const { askForPlayer, useAskingPlayer, useWallet } = await openPage();
    useWallet.getState().playAsGuest();
    expect(await askForPlayer()).toBe(useWallet.getState().player);
    expect(useAskingPlayer.getState().asking).toBe(false);
  });

  it("waits for a choice and hands it over", async () => {
    const { askForPlayer, answerWith, useAskingPlayer, useWallet } = await openPage();
    const asked = askForPlayer();
    await vi.waitFor(() => expect(useAskingPlayer.getState().asking).toBe(true));
    useWallet.getState().playAsGuest();
    answerWith(useWallet.getState().player);
    expect(await asked).toBe(useWallet.getState().player);
    expect(useAskingPlayer.getState().asking).toBe(false);
  });

  it("gives up when the dialog is closed", async () => {
    const { askForPlayer, answerWith, useAskingPlayer } = await openPage();
    const asked = askForPlayer();
    await vi.waitFor(() => expect(useAskingPlayer.getState().asking).toBe(true));
    answerWith(null);
    expect(await asked).toBeNull();
  });
});
