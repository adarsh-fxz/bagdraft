/**
 * Plays one full room on devnet's TEE rollup: the admin takes a seat, bots fill the
 * rest, the room and its seals are delegated, VRF deals, the crank runs the draft, the
 * admin's session key picks and seals a captain that RPC reads cannot see, both bells
 * ring, and the room settles back on Solana. Exercises every layer the app depends on.
 *
 *   BAGDRAFT_FAUCET_KEYPAIR=/path/faucet.json pnpm --filter @bagdraft/scripts smoke
 */
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
  mintTo,
} from "@solana/spl-token";
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";

import {
  BagdraftClient,
  CATALOG,
  DEVNET_TEE,
  EMPTY,
  PACK_SIZE,
  PROGRAM_ID,
  type RoomSnapshot,
  type RoomStateName,
  authenticateTee,
  bagScores,
  createSessionIx,
  isTaken,
  roomState,
  sealsPda,
  seatOf,
  seatOnClock,
  seatSlots,
  sendInstructions as send,
  sessionTokenPda,
  teeConnection,
} from "@bagdraft/sdk";

import { adminKeypair, faucetKeypair, sleep } from "./lib/env";

const MATCH_SECONDS = 60;
const cluster = DEVNET_TEE;

async function main(): Promise<void> {
  const admin = adminKeypair();
  const faucet = faucetKeypair();
  const base = new Connection(process.env.BAGDRAFT_BASE_RPC ?? cluster.baseRpc, "confirmed");
  const er = teeConnection(cluster, await authenticateTee(cluster, admin));
  // A fresh key with its own token reads the room the way any outsider could.
  const outsider = teeConnection(cluster, await authenticateTee(cluster, Keypair.generate()));
  const client = new BagdraftClient(base, er, cluster);
  const config = await client.fetchConfig();
  const roomId = BigInt(config.nextRoomId.toString());
  const step = (label: string, detail = "") => console.log(`${label.padEnd(14)} ${detail}`);
  const symbol = (room: RoomSnapshot, slot: number) => CATALOG[room.account.pack[slot]!]!.symbol;

  const token = getAssociatedTokenAddressSync(config.mint, admin.publicKey);
  const createToken = createAssociatedTokenAccountIdempotentInstruction(
    admin.publicKey,
    token,
    admin.publicKey,
    config.mint,
  );
  await send(base, [createToken], [admin]);
  if ((await getAccount(base, token)).amount < BigInt(config.buyIn.toString())) {
    await mintTo(base, admin, config.mint, token, faucet, BigInt(config.buyIn.toString()) * 5n);
  }

  // Wallet players draft through a session key, exactly as the app does.
  const session = Keypair.generate();
  const sessionToken = sessionTokenPda(admin.publicKey, session.publicKey);
  const openSession = createSessionIx({
    authority: admin.publicKey,
    sessionSigner: session.publicKey,
    feePayer: admin.publicKey,
    validUntil: Math.floor(Date.now() / 1000) + 3600,
    topUpLamports: BigInt(0.01 * LAMPORTS_PER_SOL),
  });
  step("session", await send(base, [openSession], [admin, session]));

  const create = await client.createRoomIx({
    creator: admin.publicKey,
    config,
    matchSeconds: MATCH_SECONDS,
  });
  step("create_room", await send(base, [create], [admin]));
  const fill = await client.fillWithBotsIx({
    caller: admin.publicKey,
    roomId,
    houseVault: config.houseVault,
  });
  step("fill_with_bots", await send(base, [fill], [admin]));
  const start = await client.startRoomIx({ payer: admin.publicKey, roomId });
  step("start_room", await send(base, [start], [admin]));

  const waitFor = async (want: RoomStateName[], timeoutSeconds: number): Promise<RoomSnapshot> => {
    const deadline = Date.now() + timeoutSeconds * 1000;
    while (Date.now() < deadline) {
      try {
        const room = await client.fetchRoom(roomId);
        if (want.includes(roomState(room.account))) return room;
      } catch {
        // The rollup may not have cloned the room yet.
      }
      await sleep(500);
    }
    throw new Error(`room ${roomId} did not reach ${want.join("/")} in ${timeoutSeconds}s`);
  };

  await waitFor(["starting"], 60);
  step("deal", await send(er, [await client.dealIx({ payer: admin.publicKey, roomId })], [admin]));
  let room = await waitFor(["dealt"], 90);
  step("dealt", room.account.pack.map((index) => CATALOG[index]!.symbol).join(" "));

  const draft = await client.startDraftIx({ payer: admin.publicKey, roomId });
  step("start_draft", await send(er, [draft], [admin]));

  const mySeat = seatOf(room.account, admin.publicKey)!;
  let sealed: number | null = null;
  let lastPick = 0;
  for (;;) {
    room = await client.fetchRoom(roomId);
    if (roomState(room.account) !== "drafting") break;
    if (room.account.pickNo > lastPick) {
      lastPick = room.account.pickNo;
      step(`pick ${lastPick}`, symbol(room, room.account.picks[lastPick - 1]!));
    }
    if (seatOnClock(room.account) === mySeat) {
      const slot = [...Array(PACK_SIZE).keys()].find((s) => !isTaken(room.account, s))!;
      const pick = await client.pickIx({
        signer: session.publicKey,
        player: admin.publicKey,
        roomId,
        slot,
        sessionToken,
      });
      await send(er, [pick], [session]);
    }
    const mine = seatSlots(room.account, mySeat);
    // The second pick: the first one is what the program takes when nobody chooses.
    if (sealed === null && mine.length > 1) {
      sealed = mine[1]!;
      const seal = await client.sealCaptainIx({
        signer: session.publicKey,
        player: admin.publicKey,
        roomId,
        slot: sealed,
        sessionToken,
      });
      const sealSignature = await send(er, [seal], [session]);
      step("seal_captain", `${symbol(room, sealed)} ${sealSignature}`);
      const account = await outsider.getAccountInfo(sealsPda(room.address));
      step("seals read", account ? "READABLE: privacy check failed" : "hidden from outsiders");
      const transaction = await outsider.getTransaction(sealSignature, {
        maxSupportedTransactionVersion: 1,
      });
      const data = transaction?.transaction.message.compiledInstructions.at(-1)?.data ?? [];
      const logs = transaction?.meta?.logMessages ?? [];
      const redacted = data.length === 0 && logs.length === 0;
      step("seal tx read", redacted ? "data and logs redacted" : "READABLE: the slot is visible");
    }
    await sleep(400);
  }
  step("live", `ends in ${MATCH_SECONDS}s`);
  const captains = [...room.account.captains];
  const revealed = captains[mySeat]!;
  step(
    "captain",
    revealed === sealed
      ? `revealed ${symbol(room, revealed)}`
      : `MISMATCH: sealed ${sealed}, revealed ${revealed === EMPTY ? "none" : revealed}`,
  );

  room = await waitFor(["ended"], MATCH_SECONDS + 60);
  const scores = bagScores(room.account).map((ppm) => `${(ppm / 10_000).toFixed(3)}%`);
  step("ended", `scores ${scores.join(" ")}, winner seat ${room.account.winner}`);
  const kept = captains.every((slot, seat) => slot === room.account.captains[seat]);
  step("captains", kept ? "unchanged since the start" : "MISMATCH: changed during the race");

  const finalize = await client.finalizeIx({ payer: admin.publicKey, room });
  step("finalize", await send(er, [finalize], [admin]));
  for (let i = 0; i < 120; i++) {
    const info = await base.getAccountInfo(room.address);
    if (info?.owner.equals(PROGRAM_ID)) break;
    await sleep(500);
  }
  room = await client.fetchRoom(roomId);
  step("settle", await send(base, [await client.settleIx({ room, config })], [admin]));
  step("done", `room ${roomId} settled`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
