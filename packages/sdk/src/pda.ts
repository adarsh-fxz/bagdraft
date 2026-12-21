import { PublicKey } from "@solana/web3.js";

import { HYDRA_EPHEMERAL_PROGRAM_ID, PROGRAM_ID } from "./constants";

const find = (seeds: (Buffer | Uint8Array)[], program = PROGRAM_ID) =>
  PublicKey.findProgramAddressSync(seeds, program)[0];

function u64(value: bigint | number): Buffer {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64LE(BigInt(value));
  return buffer;
}

export const configPda = () => find([Buffer.from("config")]);

export const houseVaultPda = () => find([Buffer.from("house")]);

export const roomPda = (id: bigint | number) => find([Buffer.from("room"), u64(id)]);

export const roomVaultPda = (room: PublicKey) => find([Buffer.from("vault"), room.toBuffer()]);

/** The room's Hydra crank: `["crank", room, 32 zero bytes]` under Hydra's ephemeral program. */
export const crankPda = (room: PublicKey) =>
  find([Buffer.from("crank"), room.toBuffer(), new Uint8Array(32)], HYDRA_EPHEMERAL_PROGRAM_ID);
