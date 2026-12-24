# BAGDRAFT

**Fantasy draft for real tokens.** Six players each draft three real tokens from a shared tree, secretly
wrap one as captain, and race their bags on live prices. The best bag takes the pot.

**Play it now:** [bagdraft.vercel.app](https://bagdraft.vercel.app). It is free, runs on Solana devnet
with test dollars, and needs no wallet.

Built for Solana Blitz v11, _Play the Market_, on Solana and MagicBlock.

![The draft: eighteen tokens hang on the tree and six sleds wait below it](docs/draft.jpg)

|                       The race, on live oracle prices                        |                     The result, paid out on Solana                     |
| :--------------------------------------------------------------------------: | :--------------------------------------------------------------------: |
| ![Six sleds race, with a chart and the standings beside them](docs/race.jpg) | ![The winner's sled, the final scores and the prizes](docs/result.jpg) |

## For judges: a 60-second check

1. Open [bagdraft.vercel.app](https://bagdraft.vercel.app), press **Play now** and choose **Guest
   wallet**. There is nothing to install. A faucet sends you test money, and one transaction opens a
   room, seats five bots and hands the room to MagicBlock.
2. When the title says **Your pick**, tap an ornament and press **Draft**. You have ten seconds;
   after that the crank picks for you.
3. **Wrap your captain.** Its move counts twice, and your choice stays hidden until the race starts.
4. Watch the **one-minute race**. Every captain opens at the start, so the standings are the real
   ones. At the finish the bags are scored on-chain, and Solana pays the winner.
5. On the result, press **Check this room** to see its account in the explorer.

To play with friends, open a room under **Play with friends**, choose a race of 1, 2, 5 or 10 minutes
and send the link. Phantom, Backpack and other Solana wallets work too.

## Architecture

Solana holds the seats and the money. MagicBlock runs the game. A room moves from one to the other
and back, and there is no game server in between.

```mermaid
flowchart TB
  P(["Player's browser<br/>guest wallet, Phantom or Backpack"])

  subgraph S["SOLANA: seats and money"]
    ROOM["Room<br/>six seats, race length"]
    VAULT[("Vault<br/>buy-ins, never delegated")]
    SETTLE["settle<br/>70% winner, 25% runner-up"]
    VAULT --> SETTLE
  end

  subgraph M["MAGICBLOCK: the game, inside a TEE"]
    VRF["VRF<br/>deals 18 tokens and the order"]
    DRAFT["Draft<br/>three picks, one sealed captain"]
    RACE["Race<br/>captains open, live standings"]
    CRANK["Hydra crank<br/>the clock and the bots"]
    ORACLE["Pricing Oracle<br/>36 live token feeds"]
    VRF --> DRAFT --> RACE
    CRANK --> DRAFT
    CRANK --> RACE
    ORACLE --> RACE
  end

  P -->|"join"| ROOM
  P -->|"buy in"| VAULT
  P -->|"pick and seal, no popups"| DRAFT
  ROOM ==>|"start_room delegates"| VRF
  RACE ==>|"finalize commits"| SETTLE
```

### One room from start to finish

```mermaid
sequenceDiagram
  autonumber
  actor P as Player
  participant S as Solana
  participant R as MagicBlock rollup
  participant X as VRF, crank and oracle

  P->>S: Open a room, seat the bots, start (one transaction)
  S->>R: The room and its sealed captains are delegated
  P->>R: deal
  X->>R: VRF callback deals the pack and the pick order
  P->>R: start_draft creates the crank and hides the captains
  loop 18 picks in snake order
    P->>R: pick, signed by the guest or session key
    X->>R: The crank picks for bots and late players
  end
  P->>R: seal_captain
  X->>R: The crank opens the captains and records every price: the race starts
  X->>R: It records the prices again and scores the bags
  P->>R: finalize
  R->>S: The room comes back with its result
  P->>S: settle pays the winner, the runner-up and the house
```

Every step that is not a player's own move can be sent by anyone. The app sends it from whichever
browser in the room gets there first, and the next player who opens a room finishes any that were
left behind.

## What Solana does

| Job                | Where                                                                                 | Why it belongs on Solana                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Seats and buy-ins  | [`lobby.rs`](programs/bagdraft/src/instructions/lobby.rs)                             | Joining moves money, so it settles on the base layer with the buy-in in the same transaction                               |
| The room vault     | A token account owned by the room's PDA                                               | It is **never delegated**. Nothing that happens on the rollup can touch it, only a payout or a refund                      |
| Payouts            | `settle` in [`settle.rs`](programs/bagdraft/src/instructions/settle.rs)               | 70% to the winner, 25% to the runner-up, the rest to the house. The three always add up to the vault                       |
| Refunds            | [`refund.rs`](programs/bagdraft/src/instructions/refund.rs)                           | A room that never fills, or whose deal never arrives, gives every buy-in back                                              |
| One popup per hour | `SessionTokenV2` from [session-keys](https://github.com/magicblock-labs/session-keys) | A wallet approves one key for an hour, and that key signs the picks                                                        |
| Usernames          | `claim_name` in [`name.rs`](programs/bagdraft/src/instructions/name.rs)               | A connected wallet picks one name for good. The name and the wallet each lead to one account, so neither can be used twice |

## What MagicBlock does

| Feature                            | Where                                                                                                   | Why the game needs it                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Private Ephemeral Rollup (TEE)** | [`start.rs`](programs/bagdraft/src/instructions/start.rs), [`seals.rs`](programs/bagdraft/src/seals.rs) | Captains stay unreadable until the race starts, so nobody can copy or counter one                                    |
| **Ephemeral Rollup**               | [`draft.rs`](programs/bagdraft/src/instructions/draft.rs)                                               | Picks are free and fast enough for a ten-second clock. One room is about 100 rollup transactions and three on Solana |
| **VRF**                            | `deal`, `callback_deal`                                                                                 | Nobody chooses the pack or the pick order, and only the first answer to a deal counts                                |
| **Hydra crank**                    | `start_draft`, `tick`, `finalize`                                                                       | The clock, the bots and both ends of the race run on-chain, without a server                                         |
| **Pricing Oracle**                 | [`oracle.rs`](programs/bagdraft/src/oracle.rs)                                                          | Start and finish prices come from Pyth Lazer feeds, checked for address, owner and age                               |
| **Commit and undelegate**          | `finalize`, `abort_room`                                                                                | The result is back on Solana before any money moves                                                                  |

## Why the result is fair

- **The deal is random.** MagicBlock VRF decides it, and the room account keeps the randomness.
- **The rollup is fixed in the program.** Anyone may start a full room, but nobody can send it to a
  validator of their own.
- **Captains are secret.** They sit in an account whose permission has no members. The TEE refuses
  every read of it and hides the seal transaction's data. The program opens every captain at once
  when the race starts. Nobody can change a choice after that, so seeing them helps no one. Bots
  always captain their first pick, and so does a player who does not choose.
- **Prices are fresh.** The program refuses a price older than three seconds and waits for the next one.
- **Feeds are steady.** We measured every feed for flicker. PNUT jumped up to 1.6% and back within
  seconds, enough to decide a race, so NEIRO took its place. In our last one-minute check of all 36
  feeds, no jump was larger than 0.06%. Run `pnpm --filter @bagdraft/scripts check:noise` to repeat it.
- **The math is exact.** Scores use whole numbers in parts per million, and payouts always add up to
  the vault, to the last unit.

## What's verified

**Room 55** was played in a browser on devnet: one guest, five bots, three picks, a sealed captain and
a one-minute race. Solana transactions link to the explorer. Rollup transactions live on the TEE, whose
RPC needs a sign-in, so they are listed by signature.

| Step                                       | Runs on | Transaction                                                                                                                                         |
| ------------------------------------------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open the room, seat five bots, delegate it | Solana  | [1u9qhMgt…](https://explorer.solana.com/tx/1u9qhMgtoKwd5y6vX1nVjL9ZhyPVpnm2SwN6gNxP8AUGPodjiC1TVaTLvDi8KLfzNPEGS2i2Exq67nP56hqKjcX?cluster=devnet)  |
| Request VRF                                | TEE     | `2bak7BbvNQfsXfCyV4bkLKnAmZyV4AfhkjuuRTZSfmjRJ84PFGqPsCKZw16XB3ZwFuPm2Q2M8EDj9uDzyLbDj42N`                                                          |
| VRF callback deals the pack                | TEE     | `5VRpQzRXgerkXuTibtbRQYFMErdXR6vBN74uvZDyPpM7S95ew5v6cKm3Ttwd7691LaTmKZNgFQ5tBoGPBW5SV3h2`                                                          |
| Hide the captains, create the crank        | TEE     | `3Y9jmzrV9jFiSXJ6LyWjkkSrwzGvWBRRETTXDCp36E1HkApk5J9QkHfgZzMWBtKqRAHofBTggBWkTq94jfbmw9cC`                                                          |
| Crank tick (one of 84)                     | TEE     | `5CxGgGVYbwvJg2MUWdez6mk1ZQMC2HzW3eCDPvBsQtNcxFCHy6gwZy5b4Sp8Ti6ZWkX9ebmMXnwjPvfyFt2ymcQn`                                                          |
| Player's pick (one of three)               | TEE     | `3ZcPyL7wyvYGyj6xkBNC3x8uMv1zXwwivKwUofr3Qaf6YbDhajJ2SSdbQs2CHxf8Kh1cL2pdcK13xJ975eh6JQxV`                                                          |
| Seal the captain                           | TEE     | `49QxLDwFhYckZbaDNzAwYVfKSYhGbJg2FiLzs2N3FfGkVxEBCWqxTfKwRBfxRxUzM2NsmMRzFKYsxTyNpJqrnrB9`                                                          |
| Open the seals, commit and undelegate      | TEE     | `5d5uMnrqwQuJbj6ykV9BjjWS3JBMvaEEhM5zzvENJnaowB6PMBF2TNc3k6e2JYd2PueFGYbYGSEncmZKarfPGgdj`                                                          |
| The room returns to Solana                 | Solana  | [5Usq9EZP…](https://explorer.solana.com/tx/5Usq9EZPXziVrcaDPcZ7c7DLogLd6c7aTeJXPb5kAZ6w628srbkwivrYnTVLpLJuV5ye73DnFUG5mYS5QzNbg2DQ?cluster=devnet) |
| Pay the winner and the house               | Solana  | [2HiFJhsx…](https://explorer.solana.com/tx/2HiFJhsx1Jps1SWRMx8PVKNaozG9VP5RZ5WF8oNw9u2xu6M7XM4jpwz88fj4BGT8FEkLVEDi47tPPm67rHhJPMdD?cluster=devnet) |

`pnpm --filter @bagdraft/scripts proof 55` lists them all, and works for any room.

**Secrecy**, checked live in room 53 by a fresh outsider key with its own TEE sign-in, while that room
was drafting:

- reading the captains returns nothing;
- the seal transaction comes back with its data and logs removed;
- the program later revealed exactly the captain that was sealed.

Rooms 53 and 55 ran on the version of the program that still opened the captains at the finish.

**A linked wallet** instead of a guest was checked in room 11, on an earlier version of the program: the
wallet signed the
[one-hour session](https://explorer.solana.com/tx/66Dpbr7ejMretnsmpzAN1p3dCBJs85VRQA5YDXgnwg4ufrwid3cjfCwKfhNSs6jqrQWuAipAMU3Fb73pwx9QpXdg?cluster=devnet)
and the money transactions, and the session key signed every pick and the captain.

**Tests**

| What                                | How                                     | Covers                                                                                                                                                                               |
| ----------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Game rules                          | `cargo test -p bagdraft`                | The deal, snake order, auto-picks, captains, scores, ties and payouts                                                                                                                |
| A full room on both layers, offline | `pnpm test:magicsvm`                    | Two humans and four bots: delegation, VRF, the crank, a session key, a timed-out player and a sealed captain that decides the winner. It ends with an empty vault, exact to the unit |
| A full room on devnet               | `pnpm --filter @bagdraft/scripts smoke` | The whole lifecycle with the secrecy checks above                                                                                                                                    |
| Client and interface                | `pnpm test`                             | The SDK mirrors the program's rules; physics, race track, wallets, charts, faucet limits, and many players opening rooms at once                                                     |

## Devnet

| What             | Address                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Program          | [`3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co`](https://explorer.solana.com/address/3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co?cluster=devnet) |
| Config           | `HUgs7kDttYLm9NePrzmGR1YL2QpiZMMjiv1qNB447CmK`                                                                                                    |
| House vault      | `4SXs5P9v9yN6vpC7ijLWCmX4ywsmMcT1vPXD7Kfw72RU`                                                                                                    |
| Test dollar mint | `HpRZorkZpDsnjuuyjueLHP55CGxUZ1g3ADrcrA37X9V4`                                                                                                    |
| Private rollup   | `devnet-tee.magicblock.app`, validator `MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo`                                                              |

## Repository

| Path                | Contents                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `programs/bagdraft` | The Anchor program. `logic.rs` holds the pure rules, `instructions/` one file per part of a room's life                      |
| `packages/sdk`      | The typed client: addresses, instructions for each layer, the TEE sign-in, views of a room and the token list                |
| `app`               | The Next.js game. `src/scene` paints the canvas with its physics, `src/components` holds the screens, `src/audio` the carols |
| `scripts`           | Devnet setup, feed and TEE checks, the full test game and the transaction list                                               |
| `tests/magicsvm`    | The offline test of a full room, with Solana and the rollup in one process                                                   |

Anchor 1.2.2, `ephemeral-rollups-sdk` 0.20.1, `hydra-api` 0.2, `session-keys` 3.1.1, Next.js 16 and React 19.

## Run it

You need Node 24, pnpm 12, Rust and Anchor 1.2.2.

```bash
pnpm install
cp .env.example app/.env.local   # set FAUCET_SECRET_KEY to enable the faucet
pnpm dev                         # http://localhost:3000, plays on the devnet program
```

To build and deploy the program:

```bash
pnpm build:program                             # anchor build, then copy the IDL into the SDK
pnpm --filter @bagdraft/scripts check:tee      # attestation, sign-in, Hydra, VRF and all 36 feeds
pnpm --filter @bagdraft/scripts setup:devnet   # test dollar, config and house vault; safe to repeat
pnpm --filter @bagdraft/scripts smoke          # play one full room
```

Anchor 1.2.2 builds SBPF v3, which needs the Agave 4.5 CLI to deploy to devnet.

## Status

Devnet only, with test money, and not audited. Two things to know:

- The race ends on fresh prices, and only the room's own crank can end it. If a drafted token's feed
  stopped at the finish and stayed down for longer than the crank keeps trying (at least ten
  minutes), that room would stay unpaid until we upgraded the program. A refund for this case is the
  first thing we would add.
- Before mainnet it needs an audit, a multisig for upgrades, and geofencing where contests for real
  money are restricted.
