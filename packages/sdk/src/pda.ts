import { PublicKey } from "@solana/web3.js";

import { HYDRA_EPHEMERAL_PROGRAM_ID, PROGRAM_ID } from "./constants";

// Seeds are built from plain byte arrays so the same code runs in Node and in browsers,
// whose Buffer polyfill lacks the bigint helpers.
const text = new TextEncoder();

const find = (seeds: Uint8Array[], program = PROGRAM_ID) =>
  PublicKey.findProgramAddressSync(seeds, program)[0];

function u64(value: bigint | number): Uint8Array {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setBigUint64(0, BigInt(value), true);
  return bytes;
}

export const configPda = () => find([text.encode("config")]);

export const houseVaultPda = () => find([text.encode("house")]);

export const roomPda = (id: bigint | number) => find([text.encode("room"), u64(id)]);

export const roomVaultPda = (room: PublicKey) => find([text.encode("vault"), room.toBytes()]);

/** The room's Hydra crank: `["crank", room, 32 zero bytes]` under Hydra's ephemeral program. */
export const crankPda = (room: PublicKey) =>
  find([text.encode("crank"), room.toBytes(), new Uint8Array(32)], HYDRA_EPHEMERAL_PROGRAM_ID);
