import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { Keypair, PublicKey, SystemProgram, type TransactionInstruction } from "@solana/web3.js";
import { NextResponse } from "next/server";

import { sendInstructions } from "@bagdraft/sdk";

import { MINT, TOKEN_DECIMALS, baseConnection } from "@/lib/chain";
import { type Purpose, SOL_NEEDS } from "@/lib/funds";
import { RateLimit } from "@/lib/rate-limit";

const TOKEN_GRANT = 200n * 10n ** BigInt(TOKEN_DECIMALS);
const TOKEN_FLOOR = 40n * 10n ** BigInt(TOKEN_DECIMALS);

const MINUTE_MS = 60_000;
/** One top-up per wallet and minute. */
const perWallet = new RateLimit(1, MINUTE_MS);
/** Enough for a room full of people on one network, too few to empty the faucet with new wallets. */
const perVisitor = new RateLimit(30, 60 * MINUTE_MS);

function faucetKey(): Keypair | null {
  const secret = process.env.FAUCET_SECRET_KEY;
  if (!secret) return null;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret) as number[]));
}

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Tops up a devnet player with SOL for fees and test dollars for buy-ins. */
export async function POST(request: Request) {
  const faucet = faucetKey();
  if (!faucet) return refuse(503, "The faucet is not configured.");

  let player: PublicKey;
  let purpose: Purpose;
  try {
    const body = (await request.json()) as { address?: string; purpose?: string };
    player = new PublicKey(body.address ?? "");
    purpose = body.purpose === "session" ? "session" : "play";
  } catch {
    return refuse(400, "Send a valid Solana address.");
  }

  // Both are taken before any waiting, so that a second request cannot slip in meanwhile.
  const wallet = player.toBase58();
  // Vercel sets this header itself, so a visitor cannot make one up.
  const visitor = request.headers.get("x-real-ip") ?? "local";
  if (!perWallet.take(wallet))
    return refuse(429, "Test funds were sent a moment ago. Try again in a minute.");
  if (!perVisitor.take(visitor)) {
    perWallet.giveBack(wallet);
    return refuse(429, "Your network has used up its test funds for now. Try again in an hour.");
  }
  const giveBack = () => {
    perWallet.giveBack(wallet);
    perVisitor.giveBack(visitor);
  };

  try {
    const instructions = await topUp(faucet.publicKey, player, purpose);
    if (instructions.length === 0) {
      giveBack();
      return refuse(409, "This wallet already has enough test funds.");
    }
    const signature = await sendInstructions(baseConnection, instructions, [faucet]);
    return NextResponse.json({ signature });
  } catch (cause) {
    giveBack();
    console.error("faucet", cause);
    return refuse(502, "The faucet transaction failed. Try again.");
  }
}

/** Instructions that send `player` what they are short of; none if they have enough. */
async function topUp(
  faucet: PublicKey,
  player: PublicKey,
  purpose: Purpose,
): Promise<TransactionInstruction[]> {
  const { floor, grant } = SOL_NEEDS[purpose];
  const tokenAccount = getAssociatedTokenAddressSync(MINT, player);
  const [lamports, token] = await Promise.all([
    baseConnection.getBalance(player),
    baseConnection.getTokenAccountBalance(tokenAccount).catch(() => null),
  ]);
  const tokens = BigInt(token?.value.amount ?? 0);

  const instructions: TransactionInstruction[] = [];
  if (lamports < floor) {
    instructions.push(
      SystemProgram.transfer({
        fromPubkey: faucet,
        toPubkey: player,
        lamports: grant - lamports,
      }),
    );
  }
  if (tokens < TOKEN_FLOOR) {
    instructions.push(
      createAssociatedTokenAccountIdempotentInstruction(faucet, tokenAccount, player, MINT),
      createMintToInstruction(MINT, tokenAccount, faucet, TOKEN_GRANT - tokens),
    );
  }
  return instructions;
}
