import { Keypair, SystemProgram, type TransactionInstruction } from "@solana/web3.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SOL_NEEDS } from "../src/lib/funds";

const chain = { lamports: 0, tokens: "0", fails: false };
const sent: TransactionInstruction[][] = [];

vi.mock("../src/lib/chain", () => ({
  MINT: Keypair.generate().publicKey,
  TOKEN_DECIMALS: 6,
  baseConnection: {
    getBalance: () => Promise.resolve(chain.lamports),
    getTokenAccountBalance: () => Promise.resolve({ value: { amount: chain.tokens } }),
  },
}));
vi.mock("@bagdraft/sdk", () => ({
  sendInstructions: (_: unknown, instructions: TransactionInstruction[]) => {
    if (chain.fails) return Promise.reject(new Error("no answer"));
    sent.push(instructions);
    return Promise.resolve("signature");
  },
}));

const newWallet = () => Keypair.generate().publicKey.toBase58();

/** A server that has just started, and a visitor asking it for funds. */
async function openFaucet() {
  vi.resetModules();
  const { POST } = await import("../src/app/api/faucet/route");
  return async (address: string, options: { purpose?: string; visitor?: string } = {}) => {
    const response = await POST(
      new Request("http://localhost/api/faucet", {
        method: "POST",
        headers: { "x-real-ip": options.visitor ?? "192.0.2.1" },
        body: JSON.stringify({ address, purpose: options.purpose }),
      }),
    );
    return response.status;
  };
}

const lamportsSent = () => {
  const transfer = sent.at(-1)!.find(({ programId }) => programId.equals(SystemProgram.programId));
  return Number(transfer?.data.readBigUInt64LE(4) ?? 0);
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubEnv("FAUCET_SECRET_KEY", JSON.stringify([...Keypair.generate().secretKey]));
  Object.assign(chain, { lamports: 0, tokens: "0", fails: false });
  sent.length = 0;
});

describe("the faucet", () => {
  it("fills a wallet up to what its next step needs", async () => {
    const ask = await openFaucet();
    chain.lamports = 5_000;
    expect(await ask(newWallet())).toBe(200);
    expect(lamportsSent()).toBe(SOL_NEEDS.play.grant - 5_000);
    expect(await ask(newWallet(), { purpose: "session" })).toBe(200);
    expect(lamportsSent()).toBe(SOL_NEEDS.session.grant - 5_000);
    expect(await ask(newWallet(), { purpose: "everything" })).toBe(200);
    expect(lamportsSent()).toBe(SOL_NEEDS.play.grant - 5_000);
  });

  it("pays a wallet once when it asks twice at the same moment", async () => {
    const ask = await openFaucet();
    const wallet = newWallet();
    expect((await Promise.all([ask(wallet), ask(wallet)])).sort()).toEqual([200, 429]);
    expect(sent).toHaveLength(1);
  });

  it("stops one visitor who keeps bringing new wallets, and nobody else", async () => {
    const ask = await openFaucet();
    for (let wallet = 0; wallet < 30; wallet++) expect(await ask(newWallet())).toBe(200);
    expect(await ask(newWallet())).toBe(429);
    expect(await ask(newWallet(), { visitor: "192.0.2.2" })).toBe(200);
  });

  it("does not count requests that sent nothing", async () => {
    const ask = await openFaucet();
    const wallet = newWallet();
    chain.fails = true;
    expect(await ask(wallet)).toBe(502);
    Object.assign(chain, { fails: false, lamports: SOL_NEEDS.play.grant, tokens: "200000000" });
    for (let time = 0; time < 40; time++) expect(await ask(wallet)).toBe(409);
    chain.lamports = 0;
    expect(await ask(wallet)).toBe(200);
  });

  it("turns down anything that is not an address", async () => {
    const ask = await openFaucet();
    expect(await ask("not an address")).toBe(400);
  });
});
