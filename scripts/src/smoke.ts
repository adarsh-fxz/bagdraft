/**
 * Plays one full room on devnet: the admin takes a seat, bots fill the rest, the room
 * is delegated, VRF deals, the crank runs the draft and both bells, and the room
 * settles back on Solana. Exercises every layer the app depends on.
 *
 *   BAGDRAFT_FAUCET_KEYPAIR=/path/faucet.json pnpm --filter @bagdraft/scripts smoke
 */
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
  mintTo,
} from "@solana/spl-token";
import { Connection } from "@solana/web3.js";

import {
  BagdraftClient,
  CATALOG,
  DEVNET,
  PACK_SIZE,
  PROGRAM_ID,
  type RoomSnapshot,
  type RoomStateName,
  bagScores,
  isTaken,
  roomState,
  seatOf,
  seatOnClock,
  sendInstructions as send,
} from "@bagdraft/sdk";

import { adminKeypair, faucetKeypair, sleep } from "./lib/env";

const MATCH_SECONDS = 60;

async function main(): Promise<void> {
  const admin = adminKeypair();
  const faucet = faucetKeypair();
  const base = new Connection(process.env.BAGDRAFT_BASE_RPC ?? DEVNET.baseRpc, "confirmed");
  const er = new Connection(DEVNET.erRpc, { commitment: "confirmed", wsEndpoint: DEVNET.erWs });
  const client = new BagdraftClient(base, er);
  const config = await client.fetchConfig();
  const roomId = BigInt(config.nextRoomId.toString());
  const step = (label: string, detail = "") => console.log(`${label.padEnd(14)} ${detail}`);

  const token = getAssociatedTokenAddressSync(config.mint, admin.publicKey);
  await send(
    base,
    [
      createAssociatedTokenAccountIdempotentInstruction(
        admin.publicKey,
        token,
        admin.publicKey,
        config.mint,
      ),
    ],
    [admin],
  );
  if ((await getAccount(base, token)).amount < BigInt(config.buyIn.toString())) {
    await mintTo(base, admin, config.mint, token, faucet, BigInt(config.buyIn.toString()) * 5n);
  }

  step(
    "create_room",
    await send(
      base,
      [
        await client.createRoomIx({
          creator: admin.publicKey,
          config,
          matchSeconds: MATCH_SECONDS,
        }),
      ],
      [admin],
    ),
  );
  step(
    "fill_with_bots",
    await send(
      base,
      [
        await client.fillWithBotsIx({
          caller: admin.publicKey,
          roomId,
          houseVault: config.houseVault,
        }),
      ],
      [admin],
    ),
  );
  step(
    "start_room",
    await send(base, [await client.startRoomIx({ payer: admin.publicKey, roomId })], [admin]),
  );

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

  step(
    "start_draft",
    await send(er, [await client.startDraftIx({ payer: admin.publicKey, roomId })], [admin]),
  );
  const mySeat = seatOf(room.account, admin.publicKey)!;
  let lastPick = 0;
  for (;;) {
    room = await client.fetchRoom(roomId);
    const state = roomState(room.account);
    if (state !== "drafting") break;
    if (room.account.pickNo > lastPick) {
      lastPick = room.account.pickNo;
      const slot = room.account.picks[lastPick - 1]!;
      step(`pick ${lastPick}`, CATALOG[room.account.pack[slot]!]!.symbol);
    }
    if (seatOnClock(room.account) === mySeat) {
      const slot = [...Array(PACK_SIZE).keys()].find((s) => !isTaken(room.account, s))!;
      await send(
        er,
        [await client.pickIx({ signer: admin.publicKey, player: admin.publicKey, roomId, slot })],
        [admin],
      );
    }
    await sleep(400);
  }
  step("live", `ends in ${MATCH_SECONDS}s`);

  room = await waitFor(["ended"], MATCH_SECONDS + 60);
  const scores = bagScores(room.account).map((ppm) => `${(ppm / 10_000).toFixed(3)}%`);
  step("ended", `scores ${scores.join(" ")} · winner seat ${room.account.winner}`);

  step(
    "finalize",
    await send(er, [await client.finalizeIx({ payer: admin.publicKey, room })], [admin]),
  );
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
