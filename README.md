# BAGDRAFT

**Fantasy draft for real tokens.** Six players buy in, verifiable randomness deals a pack of
eighteen real tokens, everyone snake-drafts a three-token bag in a live draft room and seals one
pick as captain, and the bags race on live oracle prices. Captains are revealed and doubled at the
final bell, and the best bag takes the pot.

Built on Solana with MagicBlock's Private Ephemeral Rollup for Solana Blitz v11, _Play the Market_.

**Play it:** [bagdraft.vercel.app](https://bagdraft.vercel.app) (Solana devnet, test dollars; no
wallet extension needed, or bring Phantom or Backpack)

## For judges: a 60-second check

1. Open [bagdraft.vercel.app](https://bagdraft.vercel.app), press **Play now** and choose **Guest
   wallet**. There is nothing to install or sign: the page holds a devnet key in your browser, a
   faucet sends it test SOL and $200 in test dollars, and one transaction opens your room, seats
   five house bots and hands the room to the private rollup. VRF hangs eighteen tokens on the tree,
   and the draft starts.
2. When the title says **Your pick**, tap an ornament and press **Draft**. Every pick is a free
   rollup transaction. If you wait, the crank picks for you after ten seconds.
3. After the third round, **Wrap your captain**: its move counts twice, and nobody else can see
   the choice. If you do not choose, your first pick is wrapped for you.
4. Watch the race: the sleds move with every bag's score, read each second from the MagicBlock
   Pricing Oracle. At the finish the program reveals every captain, scores the bags, commits the
   room back to Solana, and pays the winner and runner-up.

To use your own wallet, choose Phantom, Backpack or any other Solana wallet instead. It approves one
1-hour session, and the session key signs every pick from then on. **Play with friends** opens a
room with an invite link and lists the latest rooms.

Every result can be checked on-chain: the results screen links the room account (**Check this room**), and the table
below lists each step of a real room.

## How a room works

```mermaid
flowchart LR
  subgraph Solana["Solana devnet"]
    LOBBY["create_room, join_room, fill_with_bots"]
    VAULT[("Room vault: buy-ins, never delegated")]
    START["start_room: delegate room and seals"]
    SETTLE["settle: pay winner and runner-up"]
    REFUND["refund: cancelled rooms"]
  end
  subgraph PER["MagicBlock Private Ephemeral Rollup (TEE)"]
    DEAL["deal: VRF request"]
    CB["callback_deal: pack and pick order"]
    DRAFT["start_draft: seal permission, Hydra crank"]
    PICK["pick and seal_captain"]
    SEALS[("Seals: private, no members")]
    TICK["tick: crank every ~0.5 s"]
    ORACLE[("Pricing Oracle feeds")]
    FIN["finalize: unseal, commit and undelegate"]
  end
  LOBBY --> VAULT
  LOBBY --> START --> DEAL --> CB --> DRAFT
  DRAFT --> TICK
  PICK --> SEALS
  SEALS --> TICK
  ORACLE --> TICK
  TICK --> FIN --> SETTLE
  VAULT --> SETTLE
  VAULT --> REFUND
```

1. **Lobby (Solana).** A room has six seats and a fixed buy-in. Buy-ins go into a token vault owned
   by the room PDA. Bots fill empty seats on request; the house vault pays their buy-ins and
   receives their winnings. Each room also gets a seals account for its captains.
2. **Deal (private rollup).** Once full, the room and its seals are delegated to MagicBlock's
   Private Ephemeral Rollup, which runs in a TEE. `deal` requests MagicBlock VRF; the callback
   draws six tokens from each tier (blue chip, alt, meme) out of a 36-token catalog and shuffles
   the first-round pick order.
3. **Draft.** `start_draft` gives the seals a private permission with no members and creates a
   Hydra crank sponsored by the room. Players pick in snake order: the order reverses every round.
   The crank's `tick` picks for bots after two seconds and for players who run out their ten
   seconds, preferring a tier the bag lacks.
4. **Captains.** During the draft and a ten-second window after the last pick, each player seals
   one of their own picks as captain with `seal_captain`. The TEE refuses every RPC read of the
   seals account and redacts the data and logs of the seal transaction for everyone else. Bots
   captain their round-one pick.
5. **Race.** When the lock window ends, the next tick reads every drafted token's oracle feed and
   records entry prices. When the match length passes, it records exit prices, reads the seals,
   counts each captain's return twice, ranks the seats, and copies the captains into the public
   room.
6. **Settle (Solana).** `finalize` cancels the crank, closes the seals' permission, and commits and
   undelegates the room and seals. `settle` pays 70% of the pot to the winner and 25% to the
   runner-up; the house keeps 5%.
7. **Refunds.** The host can cancel a room before it fills, and anyone can once it has sat
   unfilled for ten minutes. If the VRF deal never lands, anyone can call `abort_room` after two
   minutes. `refund` then returns every buy-in.

The room driver in the app sends each permissionless step (`start_room`, `deal`, `start_draft`,
`finalize`, `settle`, `abort_room`, `refund`) from whichever player's browser gets there first.
There is no game server. A room that everyone left early is not stuck either: the next player who
opens a room or finishes a race moves it on to its payout in the background.

## How MagicBlock is used

| Feature                        | Where                                                                                                    | Why the game needs it                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Private Ephemeral Rollup (TEE) | Room and seals delegated to `devnet-tee`; the permission in [`seals.rs`](programs/bagdraft/src/seals.rs) | Captains stay unreadable until the final bell, so nobody can copy or counter a captain choice, and the bell reveals them all |
| Ephemeral Rollup               | The deal, draft and race all run on the rollup                                                           | Picks land in milliseconds and cost nothing, so a ten-second pick clock works and nobody signs a popup per pick              |
| VRF                            | `deal` and `callback_deal` in [`draft.rs`](programs/bagdraft/src/instructions/draft.rs)                  | The pack and the pick order come from randomness no player or host can choose; only the first callback for a deal applies    |
| Hydra cranks                   | `start_draft` creates it, `tick` verifies it with `require_hydra_crank`, `finalize` cancels it           | The pick clock, bot picks, the lock window and both bells run on-chain without a server                                      |
| Pricing Oracle                 | `read_price` in [`oracle.rs`](programs/bagdraft/src/oracle.rs)                                           | Entry and exit prices come from Pyth Lazer feeds republished on the rollup, checked for key, owner, posting and freshness    |
| Commit and undelegate          | `finalize` and `abort_room`                                                                              | Final picks, prices, captains and ranks return to Solana before any money moves                                              |
| Session keys                   | `pick` and `seal_captain` accept a `SessionTokenV2` as well as the player's own signature                | A wallet approves one 1-hour session; its key signs picks, captain seals and room steps, so the draft never waits on a popup |

The program is Anchor 1.2.2 with `ephemeral-rollups-sdk` 0.20.1 against MagicBlock validator 2.x.

## What's verified

Room 4, played in the browser on devnet: one human, five bots, a sealed captain, a two-minute
race. Solana transactions link to the explorer. Rollup transactions run on the TEE, whose RPC needs
an auth token, so they are listed by signature.

| Step                               | Layer  | Transaction                                                                                                                                         |
| ---------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create room, seals and buy-in      | Solana | [2kNQnprQ…](https://explorer.solana.com/tx/2kNQnprQd8FWyTCsUXJjuFJegcqrG8dwUeVpKTccCxVacPGvgMFCY2AaAWbd9xveJpFU2U2iy2Ck6kRGcPcxLN4W?cluster=devnet) |
| Seat five bots                     | Solana | [4fZeqXQQ…](https://explorer.solana.com/tx/4fZeqXQQ8PGGPCDrPQyfaUqTYy2ZDJf8yHvoymWjY73mq7uUWgSwn3t4QDNABuauLdeatxH38dTkxdhiDFEm4cdP?cluster=devnet) |
| Delegate room and seals to the TEE | Solana | [3wNH3miC…](https://explorer.solana.com/tx/3wNH3miC3rrod2LwTRJvq5FEwfmE3GamesJu4NPjotmnkEaSjdTUfDYPKzgW9xjqHgPB1R9C5b8gZEE3xV6bkK5Y?cluster=devnet) |
| Request VRF                        | TEE    | `4zNqgXmW2WRaSSTLL3UvQdDaw2xRmBDePryLwfMT2nUPWo3u3GKXLdNr7zZaSySmtFvNHLyFuA4kN5Te3RfZtX1Q`                                                          |
| VRF callback deals the pack        | TEE    | `3kJVM88GAUK9Tjgxx4LsmSxvGQRpCDbxAutzngVWcwr4DP4qPU7HMgN4CqihuPkcgdRcu3g4Je6KUKt66pBns7A1`                                                          |
| Seal permission and Hydra crank    | TEE    | `2BwQsu7i4uhsfkAVVt5JmSH8nbVdPWuNvCgQSbxxqz324oFptqmxvFft9sQuuXetJ46hbViFByJbDFeQ1idBag12`                                                          |
| Crank tick (bot pick)              | TEE    | `2E9VWcEqoEd5suJQEQpwy7qVbWjNr6zKqq4HunTevU6wTCMBc35nieCTAWqwCekA7nSsTp7wBir9hngn29H1DQsN`                                                          |
| Player pick                        | TEE    | `2JS8WoQrRFPTLEy9A4dkkEFT9TkY8fc77TB5WiHiiMBTHKs4my75eyWD3jA1mcJzQsRijPw2pi519wuwfYVARiMr`                                                          |
| Seal a captain                     | TEE    | `2onrDe23jPoc7AUSPvH7KFZBMvvuhAMKrWk8D7mZNTK7qGbMf8qXqVDUEoLDjUtQiJLbbqqHN6dkB72N5UmrrM6Q`                                                          |
| Unseal, commit and undelegate      | TEE    | `2cvAcKNN7Gsei8J5hAiWW1FEk5L912wNLtQhFBgfJM9rxWEDw9XdC84NZXGTyn5ir5c4ridjQ4y79nf868K5GvRC`                                                          |
| Room and seals return to Solana    | Solana | [jEyWAhjo…](https://explorer.solana.com/tx/jEyWAhjohoCdnNTrNP3uZTyosGe81JwK6Gjzvmav4xk7R8tdHNC9dyeshFUAF4pKfs6DaoHDPCD3LJu6APxQ2Uz?cluster=devnet)  |
| Pay winner, runner-up and house    | Solana | [2phLAf6P…](https://explorer.solana.com/tx/2phLAf6PTBvUDST8piGsD11dPsM8w9e5dTUSUGZzi9RfBybnQhAkpKAL5ubCVU1nuAD8nFaxthwVs4fmDEe19pX7?cluster=devnet) |

Since then a room opened with **Play now** does the first three steps in one transaction, for
example [room 30](https://explorer.solana.com/tx/4xSfEEPAFb7KPgCoH3gQDMcCMfQ4KcTwB1cAk5bdCEsmbhee8sMy23kWtu2UW4gBet7rAgouxANotNAYWdunCY63?cluster=devnet),
which was [paid out](https://explorer.solana.com/tx/5yV2AzS3nEeh47f7gVbfrr99b3YG2cQC4fiE5B93DEfA9fS3UuaFakxHFBFKj1f87PsVSj7EJZGrVniTtR9qv8Uf?cluster=devnet)
seconds after its race ended.

Room 11 was played the same way from a linked wallet. The wallet signed three transactions: the
[1-hour session](https://explorer.solana.com/tx/66Dpbr7ejMretnsmpzAN1p3dCBJs85VRQA5YDXgnwg4ufrwid3cjfCwKfhNSs6jqrQWuAipAMU3Fb73pwx9QpXdg?cluster=devnet),
[opening the room](https://explorer.solana.com/tx/2BVdSVdyra3HsALuGFcRX2zyWbjkZNmwY1pfT5yCufDugWj7PmhorZtpG58Sz8pCSfeKkWEWwGX33ggVJKqju6CU?cluster=devnet)
and [seating the bots](https://explorer.solana.com/tx/2cUox4V2BYALWfz4nMnaoJ593dmKCQybXfJwUsoKKUJMn2qDVH9vtky51cSS671msJAh6hB9gcGsheGv98X43hG6?cluster=devnet).
The session key signed everything after that, the pick and the sealed captain included.

Privacy, checked live by the smoke run (which drafts through a session key) with a fresh outsider
key and its own TEE token, while the room was drafting:

- reading the seals account returns nothing;
- fetching the seal transaction returns it with its instruction data and logs redacted;
- at the final bell the program reveals the sealed captain exactly as chosen.

`pnpm --filter @bagdraft/scripts smoke` replays the whole lifecycle, including these checks, and
prints every signature.

The same lifecycle also runs in-process on MagicSVM (`pnpm test:magicsvm`, about two seconds): two
humans and four bots buy in, the room and its seals are delegated, VRF deals, the test plays Hydra
cranker, player A drafts and seals through a session key while player B times out and is
auto-picked, and the oracle prices are set so that A wins only because the captain counts twice.
The room commits back to Solana and settles 70/25/5 to the last unit with an empty vault.

## Devnet

| What             | Address                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Program          | [`3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co`](https://explorer.solana.com/address/3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co?cluster=devnet) |
| Config           | `HUgs7kDttYLm9NePrzmGR1YL2QpiZMMjiv1qNB447CmK`                                                                                                    |
| House vault      | `4SXs5P9v9yN6vpC7ijLWCmX4ywsmMcT1vPXD7Kfw72RU`                                                                                                    |
| Test dollar mint | `HpRZorkZpDsnjuuyjueLHP55CGxUZ1g3ADrcrA37X9V4`                                                                                                    |
| Private rollup   | `devnet-tee.magicblock.app`, validator `MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo`                                                              |

## Repository

| Path                | Contents                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `programs/bagdraft` | Anchor program: instructions, state, the pure draft and captain rules in `logic.rs` with unit tests, oracle reads, seals privacy and the token catalog                                            |
| `packages/sdk`      | Typed TypeScript client: PDAs, instruction builders tagged by layer, TEE sign-in, room views that mirror the program's rules, the token catalog                                                   |
| `app`               | Next.js app: the title screen, rooms, the live game (tree, captains, sled race, results), stats, share images and the faucet route. `src/scene` paints the canvas scene, its physics and the race |
| `scripts`           | Catalog generation, feed and TEE checks, devnet setup and the end-to-end smoke run                                                                                                                |
| `tests/magicsvm`    | In-process MagicSVM test of a full six-seat room, Solana and the rollup in one process, paying out to the last unit                                                                               |

## Run it

You need Node 24, pnpm 12, Rust and Anchor 1.2.2.

```bash
pnpm install
cp .env.example app/.env.local   # set FAUCET_SECRET_KEY to enable the faucet
pnpm dev                         # http://localhost:3000, talks to the devnet deployment
```

Program and tests:

```bash
cargo test -p bagdraft           # draft, captain, scoring and payout rules
pnpm --filter @bagdraft/sdk test # client rules match the program
pnpm test:magicsvm               # a full room on MagicSVM: delegation, VRF, crank, seals, payout
pnpm build:program               # anchor build, then sync the IDL into the SDK
```

Deploying the program needs a CLI that knows devnet's current features: Anchor 1.2.2 builds
SBPF v3, which the Agave 4.5 CLI deploys.

```bash
pnpm --filter @bagdraft/scripts check:tee      # attestation, auth, Hydra, VRF and every feed on the TEE
pnpm --filter @bagdraft/scripts setup:devnet   # mint, config and house vault (idempotent)
pnpm --filter @bagdraft/scripts smoke          # play one full room end to end
```

## Status

Devnet only, test funds only, not audited. Before mainnet: an audit, the upgrade authority on a
multisig, and geofencing where real-money contests are restricted.
