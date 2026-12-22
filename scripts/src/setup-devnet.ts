/**
 * Idempotent devnet setup: creates the test stablecoin (6 decimals, faucet key as mint
 * authority), initializes or retunes the config, and tops up the house vault that pays
 * for bot seats. Writes the mint to `packages/sdk/src/deployments/devnet.json`.
 *
 *   BAGDRAFT_FAUCET_KEYPAIR=/path/faucet.json pnpm --filter @bagdraft/scripts setup:devnet
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { BN } from "@anchor-lang/core";
import { createMint, getAccount, mintTo } from "@solana/spl-token";
import { Connection, PublicKey } from "@solana/web3.js";

import {
  BagdraftClient,
  DEVNET_TEE,
  configPda,
  houseVaultPda,
  sendInstructions as send,
} from "@bagdraft/sdk";

import { adminKeypair, faucetKeypair } from "./lib/env";

const DEPLOYMENT = fileURLToPath(
  new URL("../../packages/sdk/src/deployments/devnet.json", import.meta.url),
);
const DECIMALS = 6;
const UNIT = 10 ** DECIMALS;
const HOUSE_TARGET = 50_000 * UNIT;

const PARAMS = {
  buyIn: new BN(20 * UNIT),
  pickSeconds: 10,
  botPickSeconds: 2,
  fillSeconds: 20,
  // About one second: the rollup makes a slot every 6 to 10 ms.
  tickIntervalSlots: 150,
};

async function main(): Promise<void> {
  const admin = adminKeypair();
  const faucet = faucetKeypair();
  const connection = new Connection(
    process.env.BAGDRAFT_BASE_RPC ?? DEVNET_TEE.baseRpc,
    "confirmed",
  );
  const client = new BagdraftClient(connection, new Connection(DEVNET_TEE.erRpc, "confirmed"));

  let mint: PublicKey;
  if (existsSync(DEPLOYMENT)) {
    mint = new PublicKey((JSON.parse(readFileSync(DEPLOYMENT, "utf8")) as { mint: string }).mint);
    console.log(`mint        ${mint.toBase58()} (existing)`);
  } else {
    mint = await createMint(connection, admin, faucet.publicKey, null, DECIMALS);
    mkdirSync(dirname(DEPLOYMENT), { recursive: true });
    writeFileSync(
      DEPLOYMENT,
      `${JSON.stringify({ mint: mint.toBase58(), firstRoom: 0 }, null, 2)}\n`,
    );
    console.log(`mint        ${mint.toBase58()} (created)`);
  }

  const houseVault = houseVaultPda();
  const configExists = (await connection.getAccountInfo(configPda())) !== null;
  const instruction = configExists
    ? await client.base.methods
        .updateConfig(PARAMS)
        .accountsPartial({ admin: admin.publicKey, config: configPda() })
        .instruction()
    : await client.base.methods
        .initConfig(PARAMS)
        .accountsPartial({ admin: admin.publicKey, config: configPda(), mint, houseVault })
        .instruction();
  await send(connection, [instruction], [admin]);
  console.log(`config      ${configPda().toBase58()} (${configExists ? "updated" : "created"})`);

  const balance = Number((await getAccount(connection, houseVault)).amount);
  if (balance < HOUSE_TARGET) {
    await mintTo(connection, admin, mint, houseVault, faucet, HOUSE_TARGET - balance);
  }
  console.log(
    `house vault ${houseVault.toBase58()} (${Math.max(balance, HOUSE_TARGET) / UNIT} tUSDC)`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
