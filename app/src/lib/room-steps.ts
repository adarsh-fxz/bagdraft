import {
  type ConfigAccount,
  type RoomSnapshot,
  SEATS,
  roomState,
  roomVaultPda,
  toBigInt,
} from "@bagdraft/sdk";
import type { Keypair, TransactionInstruction } from "@solana/web3.js";

import { type Layer, baseConnection, client } from "./chain";

/** Seconds before a pending VRF deal may be requested again (matches the program). */
const DEAL_RETRY_SECONDS = 30;
/** Seconds before a deal that never landed lets anyone abort the room (matches the program). */
const ABORT_DEAL_SECONDS = 120;

/** One transaction that moves a room forward. Anyone may send it. */
export interface Step {
  name: string;
  layer: Layer;
  build: () => Promise<TransactionInstruction>;
}

/** The next step that moves a room forward, or null while the room moves by itself. */
export async function nextStep(
  room: RoomSnapshot,
  config: ConfigAccount,
  payer: Keypair,
): Promise<Step | null> {
  const { account, delegated } = room;
  const roomId = room.id;
  const payerKey = payer.publicKey;
  const dealAge = Date.now() / 1000 - Number(toBigInt(account.dealRequestedAt));

  switch (roomState(account)) {
    case "open":
      return account.seatCount === SEATS && !delegated
        ? {
            name: "start",
            layer: "base",
            build: () => client.startRoomIx({ payer: payerKey, roomId }),
          }
        : null;
    case "starting":
      return delegated
        ? {
            name: "deal",
            layer: "er",
            build: () => client.dealIx({ payer: payerKey, roomId }),
          }
        : null;
    case "dealing":
      if (dealAge > ABORT_DEAL_SECONDS) {
        return {
          name: "abort",
          layer: "er",
          build: () => client.abortRoomIx({ payer: payerKey, roomId }),
        };
      }
      return dealAge > DEAL_RETRY_SECONDS
        ? {
            name: "deal again",
            layer: "er",
            build: () => client.dealIx({ payer: payerKey, roomId }),
          }
        : null;
    case "dealt":
      return {
        name: "start draft",
        layer: "er",
        build: () => client.startDraftIx({ payer: payerKey, roomId }),
      };
    case "ended":
      return delegated
        ? {
            name: "finalize",
            layer: "er",
            build: () => client.finalizeIx({ payer: payerKey, room }),
          }
        : {
            name: "settle",
            layer: "base",
            build: () => client.settleIx({ room, config }),
          };
    case "cancelled": {
      if (delegated) return null;
      const vault = await baseConnection.getTokenAccountBalance(roomVaultPda(room.address));
      return vault.value.amount === "0"
        ? null
        : {
            name: "refund",
            layer: "base",
            build: () => client.refundIx({ caller: payerKey, room, config }),
          };
    }
    default:
      return null;
  }
}
