import type { RoomAccount, RoomSnapshot } from "@bagdraft/sdk";
import { Keypair, PublicKey } from "@solana/web3.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { shortKey } from "../src/lib/format";
import { playersIn, viewRoom } from "../src/lib/game";
import type { Player } from "../src/lib/wallet";

/** Usernames on Solana, by wallet address. */
const chain = new Map<string, string>();
let balance = 1_000_000_000;
let reads = 0;

vi.mock("../src/lib/chain", () => ({
  baseConnection: { getBalance: () => Promise.resolve(balance) },
  client: {
    fetchNames: (wallets: PublicKey[]) => {
      reads++;
      return Promise.resolve(wallets.map((wallet) => chain.get(wallet.toBase58()) ?? null));
    },
    isNameTaken: (name: string) => Promise.resolve([...chain.values()].includes(name)),
    claimNameIx: (claim: { player: PublicKey; name: string }) => Promise.resolve(claim),
  },
}));

const requestFunds = vi.fn(() => Promise.resolve());
vi.mock("../src/lib/funds", () => ({ NAME_FLOOR: 2_000_000, requestFunds }));

const sendAsOwner = vi.fn();
vi.mock("../src/lib/wallet", () => ({ sendAsOwner }));

const land = ([claim]: { player: PublicKey; name: string }[]) => {
  chain.set(claim!.player.toBase58(), claim!.name);
  return Promise.resolve("signature");
};
const newPlayer = (kind: Player["kind"] = "wallet") =>
  ({ kind, authority: Keypair.generate().publicKey }) as Player;

/** The page as it is after a reload. */
async function openPage() {
  vi.resetModules();
  const { claimName, loadNames, useNameBook } = await import("../src/lib/name-book");
  const nameOf = (player: Player) => useNameBook.getState().names.get(player.authority.toBase58());
  return { claimName, loadNames, useNameBook, nameOf };
}

beforeEach(() => {
  chain.clear();
  balance = 1_000_000_000;
  reads = 0;
  requestFunds.mockClear();
  sendAsOwner.mockReset().mockImplementation(land);
});

describe("claiming a username", () => {
  it("shows the name as soon as the claim lands", async () => {
    const { claimName, nameOf } = await openPage();
    const player = newPlayer();
    await claimName(player, "santa");
    expect(nameOf(player)).toBe("santa");
    expect(requestFunds).not.toHaveBeenCalled();
  });

  it("is not for guests", async () => {
    const { claimName } = await openPage();
    await expect(claimName(newPlayer("guest"), "santa")).rejects.toThrow("your own wallet");
    expect(sendAsOwner).not.toHaveBeenCalled();
  });

  it("tops up a wallet that cannot pay for it", async () => {
    const { claimName } = await openPage();
    balance = 1_000;
    await claimName(newPlayer(), "santa");
    expect(requestFunds).toHaveBeenCalledOnce();
  });

  it("explains why it failed", async () => {
    const { claimName, nameOf } = await openPage();
    const player = newPlayer();
    sendAsOwner.mockRejectedValueOnce(new Error("User rejected the request."));
    await expect(claimName(player, "santa")).rejects.toThrow("Wallet request declined.");

    chain.set(newPlayer().authority.toBase58(), "santa");
    sendAsOwner.mockRejectedValueOnce(new Error("already in use"));
    await expect(claimName(player, "santa")).rejects.toThrow("Someone just took santa.");
    expect(nameOf(player)).toBeUndefined();
  });

  it("notices a claim that landed although its confirmation got lost", async () => {
    const { claimName, nameOf } = await openPage();
    const player = newPlayer();
    sendAsOwner.mockImplementationOnce(async (claims) => {
      await land(claims);
      throw new Error("transaction expired before it was confirmed");
    });
    await claimName(player, "santa");
    expect(nameOf(player)).toBe("santa");
  });
});

describe("looking up usernames", () => {
  it("asks again only for wallets without a name, and redraws only for news", async () => {
    const { loadNames, useNameBook, nameOf } = await openPage();
    const [ada, bob] = [newPlayer(), newPlayer()];
    const wallets = [ada, bob].map(({ authority }) => authority.toBase58());
    chain.set(wallets[0]!, "ada");

    await loadNames(wallets);
    expect([nameOf(ada), nameOf(bob)]).toEqual(["ada", null]);
    const { names } = useNameBook.getState();
    await loadNames(wallets);
    expect(useNameBook.getState().names).toBe(names);

    chain.set(wallets[1]!, "bob");
    await loadNames(wallets);
    expect(nameOf(bob)).toBe("bob");
    const before = reads;
    await loadNames(wallets);
    expect(reads).toBe(before);
  });
});

describe("names in a room", () => {
  const [you, ada, bob] = Array.from({ length: 3 }, () => Keypair.generate().publicKey) as [
    PublicKey,
    PublicKey,
    PublicKey,
  ];
  const account = {
    state: { open: {} },
    seats: [you, ada, bob, PublicKey.default, PublicKey.default, PublicKey.default],
    seatCount: 5,
    botMask: 0b011000,
    order: [0, 1, 2, 3, 4, 5],
    pack: new Array<number>(18).fill(255),
    picks: new Array<number>(18).fill(255),
    captains: new Array<number>(6).fill(255),
    pickNo: 0,
    buyIn: 1n,
    turnStartedAt: 0n,
    liveAt: 0n,
    endsAt: 0n,
  } as unknown as RoomAccount;

  it("lists the players once each, without bots and free seats", () => {
    expect(playersIn([account, account])).toEqual([you, ada, bob]);
  });

  it("shows a username where there is one, and the address of everyone else", () => {
    const names = new Map([
      [you.toBase58(), "santa"],
      [ada.toBase58(), "ada"],
      [bob.toBase58(), null],
    ]);
    const room = { id: 1n, account } as RoomSnapshot;
    const { seats } = viewRoom(room, you, names);
    expect(seats.map(({ name }) => name)).toEqual(["You", "ada", shortKey(bob), "Bot 1", "Bot 2"]);
    expect(viewRoom(room, null, names).seats[0]!.name).toBe("santa");
  });
});
