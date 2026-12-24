"use client";

import { PublicKey } from "@solana/web3.js";
import { create } from "zustand";

import { baseConnection, client } from "./chain";
import { PlayerError, isDeclined } from "./errors";
import type { Names } from "./format";
import { NAME_FLOOR, requestFunds } from "./funds";
import { fetchNames } from "./names";
import { type Player, sendAsOwner } from "./wallet";

/** Every username this page has read so far. */
export const useNameBook = create<{ names: Names }>(() => ({ names: new Map() }));

/** Adds what was read. A name never changes, so an older answer cannot take one away. */
function learn(found: Names): void {
  const { names } = useNameBook.getState();
  const news = [...found].filter(
    ([wallet, name]) => !names.get(wallet) && names.get(wallet) !== name,
  );
  if (news.length > 0) useNameBook.setState({ names: new Map([...names, ...news]) });
}

/** Looks up the wallets that have no known name yet. A failed read is left to the next call. */
export async function loadNames(wallets: readonly string[]): Promise<void> {
  const { names } = useNameBook.getState();
  const unnamed = wallets.filter((wallet) => !names.get(wallet));
  if (unnamed.length === 0) return;
  try {
    learn(await fetchNames(unnamed.map((wallet) => new PublicKey(wallet))));
  } catch {
    // Everyone keeps their address until then.
  }
}

/**
 * Gives a connected wallet its username, with one approval in the wallet. Guests have none:
 * their key disappears with the browser's data, and the name would be lost with it.
 */
export async function claimName(player: Player, name: string): Promise<void> {
  if (player.kind !== "wallet")
    throw new PlayerError("Connect your own wallet to pick a username.");
  const wallet = player.authority;
  if ((await baseConnection.getBalance(wallet)) < NAME_FLOOR) await requestFunds(wallet);
  try {
    await sendAsOwner([await client.claimNameIx({ player: wallet, name })]);
  } catch (cause) {
    if (isDeclined(cause)) throw new PlayerError("Wallet request declined.");
    // The claim may have landed although its confirmation got lost, or somebody was faster.
    const own = (await fetchNames([wallet])).get(wallet.toBase58());
    if (!own) {
      if (await client.isNameTaken(name)) {
        throw new PlayerError(`Someone just took ${name}. Try another name.`);
      }
      throw cause;
    }
    learn(new Map([[wallet.toBase58(), own]]));
    return;
  }
  learn(new Map([[wallet.toBase58(), name]]));
}
