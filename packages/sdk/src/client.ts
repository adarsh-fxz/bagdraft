import { AnchorProvider, BN, Program } from "@anchor-lang/core";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  type Connection,
  PublicKey,
  type Transaction,
  type TransactionInstruction,
  type VersionedTransaction,
} from "@solana/web3.js";

import { type Cluster, DELEGATION_PROGRAM_ID, DEVNET_TEE } from "./constants";
import type { Bagdraft } from "./idl/bagdraft";
import idl from "./idl/bagdraft.json";
import {
  configPda,
  crankPda,
  namePda,
  permissionPda,
  profilePda,
  roomPda,
  roomVaultPda,
  sealsPda,
} from "./pda";
import { type ConfigAccount, type RoomAccount, isBot } from "./room";

/** The most accounts that one RPC request may ask for. */
const MAX_ACCOUNTS = 100;

type ProviderWallet = ConstructorParameters<typeof AnchorProvider>[1];

/** The client only builds instructions and reads accounts; callers sign and send. */
const READ_ONLY_WALLET: ProviderWallet = {
  publicKey: PublicKey.default,
  signTransaction: <T extends Transaction | VersionedTransaction>(tx: T) => Promise.resolve(tx),
  signAllTransactions: <T extends Transaction | VersionedTransaction>(txs: T[]) =>
    Promise.resolve(txs),
};

export interface RoomSnapshot {
  id: bigint;
  address: PublicKey;
  account: RoomAccount;
  /** True while the room lives on the rollup. */
  delegated: boolean;
}

/**
 * Typed access to the program on both layers. Lobby and settlement instructions go to
 * Solana (`base`); deal, draft and finalize go to the Ephemeral Rollup (`er`).
 */
export class BagdraftClient {
  readonly base: Program<Bagdraft>;
  readonly er: Program<Bagdraft>;

  constructor(
    readonly baseConnection: Connection,
    readonly erConnection: Connection,
    readonly cluster: Cluster = DEVNET_TEE,
  ) {
    const options = { commitment: "confirmed" as const };
    this.base = new Program(
      idl as Bagdraft,
      new AnchorProvider(baseConnection, READ_ONLY_WALLET, options),
    );
    this.er = new Program(
      idl as Bagdraft,
      new AnchorProvider(erConnection, READ_ONLY_WALLET, options),
    );
  }

  fetchConfig(): Promise<ConfigAccount> {
    return this.base.account.config.fetch(configPda());
  }

  /** Reads a room from whichever layer currently owns it. */
  async fetchRoom(id: bigint | number): Promise<RoomSnapshot> {
    const address = roomPda(id);
    const info = await this.baseConnection.getAccountInfo(address);
    if (!info) throw new Error(`room ${id} does not exist`);
    const delegated = info.owner.equals(DELEGATION_PROGRAM_ID);
    const account = delegated
      ? await this.er.account.room.fetch(address)
      : this.decodeRoom(info.data);
    return { id: BigInt(id), address, account, delegated };
  }

  /**
   * Every room currently on Solana: open rooms and finished ones. Rooms out on the
   * rollup are not included. Rooms from an earlier account layout are skipped.
   */
  async listRooms(): Promise<RoomSnapshot[]> {
    const accounts = await this.base.account.room.all([{ dataSize: this.base.account.room.size }]);
    return accounts.map(({ publicKey, account }) => ({
      id: BigInt(account.id.toString()),
      address: publicKey,
      account,
      delegated: false,
    }));
  }

  decodeRoom(data: Buffer): RoomAccount {
    return this.base.coder.accounts.decode<RoomAccount>("room", data);
  }

  /** The username of each wallet on Solana, in the same order; null for a wallet without one. */
  async fetchNames(wallets: readonly PublicKey[]): Promise<(string | null)[]> {
    const profiles = wallets.map(profilePda);
    const batches: PublicKey[][] = [];
    for (let start = 0; start < profiles.length; start += MAX_ACCOUNTS) {
      batches.push(profiles.slice(start, start + MAX_ACCOUNTS));
    }
    const infos = await Promise.all(
      batches.map((batch) => this.baseConnection.getMultipleAccountsInfo(batch)),
    );
    return infos
      .flat()
      .map(
        (info) =>
          info && this.base.coder.accounts.decode<{ name: string }>("profile", info.data).name,
      );
  }

  /** Whether a wallet already holds this username. */
  async isNameTaken(name: string): Promise<boolean> {
    return (await this.baseConnection.getAccountInfo(namePda(name))) !== null;
  }

  // Solana

  /** Gives the player's wallet a username for good. The wallet signs and pays the rent. */
  claimNameIx(args: { player: PublicKey; name: string }): Promise<TransactionInstruction> {
    return this.base.methods
      .claimName(args.name)
      .accountsPartial({
        player: args.player,
        nameRecord: namePda(args.name),
        profile: profilePda(args.player),
      })
      .instruction();
  }

  createRoomIx(args: {
    creator: PublicKey;
    config: ConfigAccount;
    matchSeconds: number;
  }): Promise<TransactionInstruction> {
    const room = roomPda(BigInt(args.config.nextRoomId.toString()));
    return this.base.methods
      .createRoom(args.matchSeconds)
      .accountsPartial({
        creator: args.creator,
        config: configPda(),
        room,
        vault: roomVaultPda(room),
        seals: sealsPda(room),
        creatorToken: getAssociatedTokenAddressSync(args.config.mint, args.creator),
        mint: args.config.mint,
      })
      .instruction();
  }

  joinRoomIx(args: {
    player: PublicKey;
    roomId: bigint;
    mint: PublicKey;
  }): Promise<TransactionInstruction> {
    const room = roomPda(args.roomId);
    return this.base.methods
      .joinRoom()
      .accountsPartial({
        player: args.player,
        room,
        vault: roomVaultPda(room),
        playerToken: getAssociatedTokenAddressSync(args.mint, args.player),
      })
      .instruction();
  }

  fillWithBotsIx(args: {
    caller: PublicKey;
    roomId: bigint;
    houseVault: PublicKey;
  }): Promise<TransactionInstruction> {
    const room = roomPda(args.roomId);
    return this.base.methods
      .fillWithBots()
      .accountsPartial({
        caller: args.caller,
        config: configPda(),
        room,
        vault: roomVaultPda(room),
        houseVault: args.houseVault,
      })
      .instruction();
  }

  startRoomIx(args: { payer: PublicKey; roomId: bigint }): Promise<TransactionInstruction> {
    return this.base.methods
      .startRoom(new BN(args.roomId.toString()))
      .accountsPartial({
        payer: args.payer,
        room: roomPda(args.roomId),
        seals: sealsPda(roomPda(args.roomId)),
      })
      .instruction();
  }

  settleIx(args: { room: RoomSnapshot; config: ConfigAccount }): Promise<TransactionInstruction> {
    const { account, address } = args.room;
    const payoutAccount = (seat: number) =>
      isBot(account, seat)
        ? null
        : getAssociatedTokenAddressSync(args.config.mint, account.seats[seat]!);
    return this.base.methods
      .settle()
      .accountsPartial({
        config: configPda(),
        room: address,
        vault: roomVaultPda(address),
        houseVault: args.config.houseVault,
        winnerToken: payoutAccount(account.winner),
        runnerUpToken: payoutAccount(account.runnerUp),
      })
      .instruction();
  }

  /**
   * Cancels an open room (host anytime, anyone once abandoned) or refunds an aborted
   * one. Every human seat gets its buy-in back; bot buy-ins return to the house.
   */
  refundIx(args: {
    caller: PublicKey;
    room: RoomSnapshot;
    config: ConfigAccount;
  }): Promise<TransactionInstruction> {
    const { account, address } = args.room;
    const humans = Array.from({ length: account.seatCount }, (_, seat) => seat)
      .filter((seat) => !isBot(account, seat))
      .map((seat) => ({
        pubkey: getAssociatedTokenAddressSync(args.config.mint, account.seats[seat]!),
        isSigner: false,
        isWritable: true,
      }));
    return this.base.methods
      .refund()
      .accountsPartial({
        caller: args.caller,
        config: configPda(),
        room: address,
        vault: roomVaultPda(address),
        houseVault: args.config.houseVault,
      })
      .remainingAccounts(humans)
      .instruction();
  }

  // Ephemeral Rollup

  dealIx(args: { payer: PublicKey; roomId: bigint }): Promise<TransactionInstruction> {
    return this.er.methods
      .deal()
      .accountsPartial({ payer: args.payer, room: roomPda(args.roomId) })
      .instruction();
  }

  startDraftIx(args: { payer: PublicKey; roomId: bigint }): Promise<TransactionInstruction> {
    const room = roomPda(args.roomId);
    const seals = sealsPda(room);
    return this.er.methods
      .startDraft()
      .accountsPartial({
        payer: args.payer,
        room,
        seals,
        permission: permissionPda(seals),
        crank: crankPda(room),
      })
      .instruction();
  }

  /** `signer` is the player's wallet, or a session key with `sessionToken` set. */
  pickIx(args: {
    signer: PublicKey;
    player: PublicKey;
    roomId: bigint;
    slot: number;
    sessionToken?: PublicKey | null;
  }): Promise<TransactionInstruction> {
    return this.er.methods
      .pick(args.slot)
      .accountsPartial({
        signer: args.signer,
        player: args.player,
        room: roomPda(args.roomId),
        sessionToken: args.sessionToken ?? null,
      })
      .instruction();
  }

  /** Seals one of the player's picks as captain; hidden on the TEE until the race starts. */
  sealCaptainIx(args: {
    signer: PublicKey;
    player: PublicKey;
    roomId: bigint;
    slot: number;
    sessionToken?: PublicKey | null;
  }): Promise<TransactionInstruction> {
    const room = roomPda(args.roomId);
    return this.er.methods
      .sealCaptain(args.slot)
      .accountsPartial({
        signer: args.signer,
        player: args.player,
        room,
        seals: sealsPda(room),
        sessionToken: args.sessionToken ?? null,
      })
      .instruction();
  }

  finalizeIx(args: { payer: PublicKey; room: RoomSnapshot }): Promise<TransactionInstruction> {
    const seals = sealsPda(args.room.address);
    return this.er.methods
      .finalize()
      .accountsPartial({
        payer: args.payer,
        room: args.room.address,
        seals,
        permission: permissionPda(seals),
        crank: args.room.account.crank,
      })
      .instruction();
  }

  /** Calls off a room whose VRF deal never landed, returning it to Solana for refunds. */
  abortRoomIx(args: { payer: PublicKey; roomId: bigint }): Promise<TransactionInstruction> {
    const room = roomPda(args.roomId);
    return this.er.methods
      .abortRoom()
      .accountsPartial({ payer: args.payer, room, seals: sealsPda(room) })
      .instruction();
  }
}
