import { AsyncLocalStorage } from "node:async_hooks";

import { Keypair, type PublicKey } from "@solana/web3.js";
import { roomPda } from "@bagdraft/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Kind = "guest" | "wallet";
interface Visitor {
  kind: Kind;
  authority: PublicKey;
  sends: number;
}

/** Whose page the code is running for, as every visitor has their own. */
const page = new AsyncLocalStorage<Visitor>();
/** Milliseconds a read or a transaction takes. */
const READ_MS = 100;
const LAND_MS = 700;

const chain = {
  next: 1n,
  creators: new Map<string, PublicKey>(),
  /** Set to make every transaction fail or lose its confirmation. */
  failure: null as Error | null,
  loseConfirmation: false,
  showsRooms: true,
};
const pass = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

vi.mock("../src/lib/chain", () => ({
  client: {
    fetchConfig: async () => {
      const nextRoomId = chain.next;
      await pass(READ_MS);
      return { nextRoomId, buyIn: 20n, houseVault: null };
    },
    createRoomIx: ({ config }: { config: { nextRoomId: bigint } }) =>
      Promise.resolve({ room: config.nextRoomId }),
    fillWithBotsIx: () => Promise.resolve({}),
    startRoomIx: () => Promise.resolve({}),
    decodeRoom: (creator: PublicKey) => ({ creator }),
  },
  baseConnection: {
    getAccountInfo: async (address: PublicKey) => {
      await pass(READ_MS);
      const creator = chain.creators.get(address.toBase58());
      return creator && chain.showsRooms ? { data: creator } : null;
    },
  },
}));

const ensureFunds = vi.fn(() => pass(3_000));
vi.mock("../src/lib/funds", () => ({ ensureFunds }));

vi.mock("../src/lib/wallet", () => ({
  useWallet: { getState: () => ({ player: page.getStore() }) },
  sendAsOwner: async ([create]: { room: bigint }[]) => {
    const visitor = page.getStore()!;
    visitor.sends++;
    await pass(LAND_MS);
    if (chain.failure) throw chain.failure;
    if (create!.room !== chain.next) throw new Error("custom program error: 0x7d6");
    chain.creators.set(roomPda(create!.room).toBase58(), visitor.authority);
    chain.next++;
    if (chain.loseConfirmation) throw new Error("expired before it was confirmed");
    return "signature";
  },
}));

const { openRoom } = await import("../src/lib/rooms");

function visit(kind: Kind = "guest") {
  const visitor: Visitor = { kind, authority: Keypair.generate().publicKey, sends: 0 };
  const room = page.run(visitor, () => openRoom(60, true));
  room.catch(() => undefined);
  return { visitor, room };
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(chain, { next: 1n, failure: null, loseConfirmation: false, showsRooms: true });
  chain.creators.clear();
});
afterEach(() => vi.useRealTimers());

describe("opening a room", () => {
  it("gives everyone a room when guests press Play at the same moment", async () => {
    const visits = Array.from({ length: 6 }, () => visit());
    await vi.advanceTimersByTimeAsync(60_000);
    const rooms = await Promise.all(visits.map(({ room }) => room));
    expect([...rooms].sort()).toEqual([1n, 2n, 3n, 4n, 5n, 6n]);
    visits.forEach(({ visitor }, index) =>
      expect(chain.creators.get(roomPda(rooms[index]!).toBase58())).toBe(visitor.authority),
    );
  });

  it("reads the room number after the funds have arrived", async () => {
    const { visitor, room } = visit();
    await vi.advanceTimersByTimeAsync(2_000);
    chain.next = 5n;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await room).toBe(5n);
    expect(visitor.sends).toBe(1);
  });

  it("tries again when the room that took the number is not visible yet", async () => {
    chain.showsRooms = false;
    const visits = [visit(), visit()];
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await Promise.all(visits.map(({ room }) => room))).sort()).toEqual([1n, 2n]);
  });

  it("finds its own room when only the confirmation got lost", async () => {
    chain.loseConfirmation = true;
    const { visitor, room } = visit();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await room).toBe(1n);
    expect(visitor.sends).toBe(1);
  });

  it("does not repeat a transaction that failed for another reason", async () => {
    chain.failure = new Error("insufficient funds");
    const { visitor, room } = visit();
    await vi.advanceTimersByTimeAsync(60_000);
    await expect(room).rejects.toThrow("insufficient funds");
    expect(visitor.sends).toBe(1);
  });

  it("asks the owner of a wallet to approve at most three times", async () => {
    chain.failure = new Error("custom program error: 0x7d6");
    const { visitor, room } = visit("wallet");
    await vi.advanceTimersByTimeAsync(60_000);
    await expect(room).rejects.toThrow("0x7d6");
    expect(visitor.sends).toBe(3);
  });
});
