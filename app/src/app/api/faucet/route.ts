import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { NextResponse } from "next/server";

import { sendInstructions } from "@bagdraft/sdk";

import { MINT, TOKEN_DECIMALS, baseConnection } from "@/lib/chain";

/** Enough SOL for a few rooms' rent and fees. */
const SOL_GRANT = 0.05 * LAMPORTS_PER_SOL;
const SOL_FLOOR = 0.02 * LAMPORTS_PER_SOL;
const TOKEN_GRANT = 200n * 10n ** BigInt(TOKEN_DECIMALS);
const TOKEN_FLOOR = 40n * 10n ** BigInt(TOKEN_DECIMALS);
const COOLDOWN_MS = 60_000;

const lastGrant = new Map<string, number>();

function faucetKey(): Keypair | null {
  const secret = process.env.FAUCET_SECRET_KEY;
  if (!secret) return null;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret) as number[]));
}

/** Tops up a devnet player with SOL for fees and test dollars for buy-ins. */
export async function POST(request: Request) {
  const faucet = faucetKey();
  if (!faucet) {
    return NextResponse.json({ error: "The faucet is not configured." }, { status: 503 });
  }

  let player: PublicKey;
  try {
    const body = (await request.json()) as { address?: string };
    player = new PublicKey(body.address ?? "");
  } catch {
    return NextResponse.json({ error: "Send a valid Solana address." }, { status: 400 });
  }

  const now = Date.now();
  if (now - (lastGrant.get(player.toBase58()) ?? 0) < COOLDOWN_MS) {
    return NextResponse.json({ error: "Test funds were sent a moment ago." }, { status: 429 });
  }

  const tokenAccount = getAssociatedTokenAddressSync(MINT, player);
  const [lamports, token] = await Promise.all([
    baseConnection.getBalance(player),
    baseConnection.getTokenAccountBalance(tokenAccount).catch(() => null),
  ]);
  const tokens = BigInt(token?.value.amount ?? 0);

  const instructions = [];
  if (lamports < SOL_FLOOR) {
    instructions.push(
      SystemProgram.transfer({
        fromPubkey: faucet.publicKey,
        toPubkey: player,
        lamports: SOL_GRANT - lamports,
      }),
    );
  }
  if (tokens < TOKEN_FLOOR) {
    instructions.push(
      createAssociatedTokenAccountIdempotentInstruction(
        faucet.publicKey,
        tokenAccount,
        player,
        MINT,
      ),
      createMintToInstruction(MINT, tokenAccount, faucet.publicKey, TOKEN_GRANT - tokens),
    );
  }
  if (instructions.length === 0) {
    return NextResponse.json(
      { error: "This wallet already has enough test funds." },
      { status: 409 },
    );
  }

  // Taken before sending, so that a second request cannot slip in meanwhile.
  lastGrant.set(player.toBase58(), now);
  try {
    const signature = await sendInstructions(baseConnection, instructions, [faucet]);
    return NextResponse.json({ signature });
  } catch (cause) {
    lastGrant.delete(player.toBase58());
    console.error("faucet", cause);
    return NextResponse.json(
      { error: "The faucet transaction failed. Try again." },
      { status: 502 },
    );
  }
}
