import { type Connection, Keypair, type PublicKey } from "@solana/web3.js";
import { describe, expect, it } from "vitest";

import { BagdraftClient, nameIssue, namePda, profilePda } from "../src";

/** The same names as in the tests of `logic.rs`. */
describe("username rules match the program", () => {
  it("accepts short names with one spelling", () => {
    for (const name of ["ada", "santa_24", "0123456789ab", "___"]) {
      expect(nameIssue(name), name).toBeNull();
    }
    expect(nameIssue("")).toBe("short");
    expect(nameIssue("ab")).toBe("short");
    expect(nameIssue("0123456789abc")).toBe("long");
    for (const name of ["Santa", "jo e", "a-b", "zoë", "bob\n", "аda"]) {
      expect(nameIssue(name), name).toBe("characters");
    }
  });

  it("keeps names that could pass for someone else", () => {
    for (const name of ["bot", "bot1", "bot_2", "you", "guest", "bagdraft"]) {
      expect(nameIssue(name), name).toBe("reserved");
    }
    for (const name of ["robot", "youssef", "guest_1", "santa"]) {
      expect(nameIssue(name), name).toBeNull();
    }
  });
});

describe("reading usernames", () => {
  const accounts = new Map<string, { data: Buffer }>();
  const batches: number[] = [];
  const connection = {
    getMultipleAccountsInfo: (keys: PublicKey[]) => {
      batches.push(keys.length);
      return Promise.resolve(keys.map((key) => accounts.get(key.toBase58()) ?? null));
    },
    getAccountInfo: (key: PublicKey) => Promise.resolve(accounts.get(key.toBase58()) ?? null),
  } as unknown as Connection;
  const client = new BagdraftClient(connection, connection);

  it("finds the names of many wallets, a hundred at a time", async () => {
    const wallets = Array.from({ length: 130 }, () => Keypair.generate().publicKey);
    const profile = await client.base.coder.accounts.encode("profile", { name: "santa" });
    accounts.set(profilePda(wallets[120]!).toBase58(), { data: profile });

    const names = await client.fetchNames(wallets);
    expect(names).toHaveLength(130);
    expect(names[120]).toBe("santa");
    expect(names.filter((name) => name !== null)).toHaveLength(1);
    expect(batches).toEqual([100, 30]);
  });

  it("knows a taken name from a free one", async () => {
    accounts.set(namePda("santa").toBase58(), { data: Buffer.alloc(40) });
    expect(await client.isNameTaken("santa")).toBe(true);
    expect(await client.isNameTaken("rudolph")).toBe(false);
  });

  it("claims a name with the wallet as signer and payer", async () => {
    const player = Keypair.generate().publicKey;
    const { keys } = await client.claimNameIx({ player, name: "santa" });
    expect(keys[0]).toEqual({ pubkey: player, isSigner: true, isWritable: true });
    expect(keys[1]!.pubkey.equals(namePda("santa"))).toBe(true);
    expect(keys[2]!.pubkey.equals(profilePda(player))).toBe(true);
  });
});
