/**
 * Checks that the TEE rollup has everything a room needs: a valid attestation, an auth
 * token for our key, the Hydra and VRF programs, the delegated VRF queue, and every
 * catalog price feed live.
 *
 *   pnpm --filter @bagdraft/scripts check:tee
 */
import { verifyTeeRpcIntegrity } from "@magicblock-labs/ephemeral-rollups-sdk";
import { PublicKey } from "@solana/web3.js";

import {
  CATALOG,
  DEVNET_TEE,
  authenticateTee,
  teeConnection,
  HYDRA_EPHEMERAL_PROGRAM_ID,
  PRICE_ORACLE_PROGRAM_ID,
  catalogFeed,
  decodeFeed,
} from "@bagdraft/sdk";

import { adminKeypair } from "./lib/env";

const VRF_PROGRAM_ID = new PublicKey("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
const EPHEMERAL_VRF_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
/** The same limit as `MAX_PRICE_AGE_SECONDS` in the program. */
const MAX_AGE_SECONDS = 3;

async function main(): Promise<void> {
  const admin = adminKeypair();
  await verifyTeeRpcIntegrity(DEVNET_TEE.erRpc);
  console.log("attestation  verified");

  const auth = await authenticateTee(DEVNET_TEE, admin);
  console.log(`auth token   expires ${new Date(auth.expiresAt).toISOString()}`);
  const connection = teeConnection(DEVNET_TEE, auth);

  const programs = await connection.getMultipleAccountsInfo([
    HYDRA_EPHEMERAL_PROGRAM_ID,
    VRF_PROGRAM_ID,
    EPHEMERAL_VRF_QUEUE,
  ]);
  console.log(`hydra        ${programs[0]?.executable ? "ok" : "MISSING"}`);
  console.log(`vrf program  ${programs[1]?.executable ? "ok" : "MISSING"}`);
  console.log(`vrf queue    ${programs[2] ? "ok" : "MISSING"}`);

  const feeds = await connection.getMultipleAccountsInfo(CATALOG.map((_, i) => catalogFeed(i)));
  const now = Math.floor(Date.now() / 1000);
  const live = feeds.filter((account) => {
    if (!account?.owner.equals(PRICE_ORACLE_PROGRAM_ID)) return false;
    const feed = decodeFeed(account.data);
    return feed.postedSlot > 0n && feed.raw > 0n && now - feed.publishTime <= MAX_AGE_SECONDS;
  }).length;
  console.log(`price feeds  ${live}/${CATALOG.length} live`);

  if (!programs.every(Boolean) || live < CATALOG.length) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
