/**
 * Lists every transaction of one room on Solana and on the TEE rollup, oldest first, with
 * the program instructions each one ran. The README's proof table comes from it.
 *
 *   pnpm --filter @bagdraft/scripts proof <room-id>
 */
import { Connection, Keypair } from "@solana/web3.js";

import {
  DEVNET_TEE,
  authenticateTee,
  roomPda,
  roomVaultPda,
  sealsPda,
  teeConnection,
} from "@bagdraft/sdk";

import { sleep } from "./lib/env";

const INSTRUCTION = /Program log: Instruction: (\w+)/;
/** The public endpoints answer about this many requests at once without refusing. */
const PARALLEL = 5;

async function list(layer: string, connection: Connection, room: bigint): Promise<void> {
  const address = roomPda(room);
  const pages = await Promise.all(
    [address, sealsPda(address), roomVaultPda(address)].map((key) =>
      connection.getSignaturesForAddress(key, { limit: 1_000 }),
    ),
  );
  const found = new Map(pages.flat().map((entry) => [entry.signature, entry]));
  const oldestFirst = [...found.values()].filter(({ err }) => !err).sort((a, b) => a.slot - b.slot);
  console.log(`\n${layer}: ${oldestFirst.length} transactions`);

  const counts = new Map<string, number>();
  for (let from = 0; from < oldestFirst.length; from += PARALLEL) {
    const group = oldestFirst.slice(from, from + PARALLEL);
    const transactions = await Promise.all(
      group.map(({ signature }) =>
        connection.getTransaction(signature, { maxSupportedTransactionVersion: 1 }),
      ),
    );
    group.forEach(({ signature }, index) => {
      const logs = transactions[index]?.meta?.logMessages ?? [];
      const names = logs.flatMap((line) => INSTRUCTION.exec(line)?.[1] ?? []).join(" ");
      const label = names || "(redacted)";
      const count = (counts.get(label) ?? 0) + 1;
      counts.set(label, count);
      // The crank ticks about once a second; a few of them tell the story.
      if (count <= 3) console.log(`${signature}  ${label}`);
    });
    await sleep(100);
  }
  console.log([...counts].map(([label, count]) => `${count} × ${label}`).join("\n"));
}

async function main(): Promise<void> {
  const room = BigInt(process.argv[2] ?? "");
  const er = teeConnection(DEVNET_TEE, await authenticateTee(DEVNET_TEE, Keypair.generate()));
  await list("Solana", new Connection(DEVNET_TEE.baseRpc, "confirmed"), room);
  await list("TEE rollup", er, room);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
