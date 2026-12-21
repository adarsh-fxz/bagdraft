# BAGDRAFT

**Fantasy draft for real tokens.** Six players buy in, verifiable randomness deals a pack of
eighteen real tokens, everyone snake-drafts a three-token bag in a live draft room, and the bags
race on live oracle prices. The best bag at the final bell takes the pot.

Built on Solana with MagicBlock Ephemeral Rollups for Solana Blitz v11, _Play the Market_.

**Play it:** [bagdraft.vercel.app](https://bagdraft.vercel.app) (Solana devnet, test dollars, no
wallet extension needed)

## For judges: a 60-second check

1. Open [bagdraft.vercel.app/play](https://bagdraft.vercel.app/play) and press **Get test funds**
   in the top bar. The page holds a devnet key in your browser and a faucet sends it test SOL and
   $200 in test dollars.
2. Press **Open room**, then **Start now with bots**. House bots take the five empty seats. Within
   a few seconds the room moves to the rollup, VRF deals the pack, and the draft clock starts.
3. Draft when the banner says **You. Pick a token.** Every pick is a free rollup transaction with
   no popup. If you wait, the crank picks for you after ten seconds.
4. Watch the race: every bag re-scores each second from the MagicBlock Pricing Oracle. At the
   final bell the program scores the bags, the room commits back to Solana, and the winner and
   runner-up are paid. Your balance updates in the top bar.

Every result can be checked on-chain: the results screen links the room account, and the table
below links each step of a real room.

## How a room works

```mermaid
flowchart LR
  subgraph Solana["Solana devnet"]
    LOBBY["create_room, join_room, fill_with_bots"]
    VAULT[("Room vault: buy-ins, never delegated")]
    START["start_room: delegate"]
    SETTLE["settle: pay winner and runner-up"]
  end
  subgraph ER["MagicBlock Ephemeral Rollup"]
    DEAL["deal: VRF request"]
    CB["callback_deal: pack and pick order"]
    DRAFT["start_draft: create Hydra crank"]
    PICK["pick: player or session key"]
    TICK["tick: crank every ~0.5 s"]
    ORACLE[("Pricing Oracle feeds")]
    FIN["finalize: cancel crank, commit and undelegate"]
  end
  LOBBY --> VAULT
  LOBBY --> START --> DEAL --> CB --> DRAFT
  DRAFT --> TICK
  PICK --> TICK
  ORACLE --> TICK
  TICK --> FIN --> SETTLE
  VAULT --> SETTLE
```

1. **Lobby (Solana).** A room has six seats and a fixed buy-in. Buy-ins go into a token vault owned
   by the room PDA. Bots fill empty seats on request; the house vault pays their buy-ins and
   receives their winnings.
2. **Deal (rollup).** Once full, the room is delegated to the rollup. `deal` requests MagicBlock
   VRF; the callback draws six tokens from each tier (blue chip, alt, meme) out of a 36-token
   catalog and shuffles the first-round pick order.
3. **Draft (rollup).** `start_draft` creates a Hydra crank sponsored by the room. Players pick in
   snake order: the order reverses every round. The crank's `tick` picks for bots after two
   seconds and for players who run out their ten seconds, preferring a tier the bag lacks.
4. **Race (rollup).** When the eighteenth pick lands, the next tick reads every drafted token's
   oracle feed and records entry prices. When the match length passes, it records exit prices,
   computes each bag's return in parts per million, and ranks the seats.
5. **Settle (Solana).** `finalize` cancels the crank and commits and undelegates the room.
   `settle` pays 70% of the pot to the winner and 25% to the runner-up; the house keeps 5%.

The room driver in the app sends each permissionless step (`start_room`, `deal`, `start_draft`,
`finalize`, `settle`) from whichever player's browser gets there first. There is no game server.

## How MagicBlock is used

| Feature               | Where                                                                                          | Why the game needs it                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Ephemeral Rollup      | The room is delegated for the deal, the draft and the race                                     | Picks land in milliseconds and cost nothing, so a ten-second pick clock works and nobody signs a popup per pick                   |
| VRF                   | `deal` and `callback_deal` in [`draft.rs`](programs/bagdraft/src/instructions/draft.rs)        | The pack and the pick order come from randomness no player or host can choose; only the first callback for a pending deal applies |
| Hydra cranks          | `start_draft` creates it, `tick` verifies it with `require_hydra_crank`, `finalize` cancels it | The pick clock, bot picks and both bells run on-chain without a server                                                            |
| Pricing Oracle        | `read_price` in [`oracle.rs`](programs/bagdraft/src/oracle.rs)                                 | Entry and exit prices come from Pyth Lazer feeds republished on the rollup, checked for key, owner, posting and freshness         |
| Commit and undelegate | `finalize`                                                                                     | Final picks, prices and ranks return to Solana before any money moves                                                             |
| Session keys          | `pick` accepts a `SessionTokenV2` as well as the player's own signature                        | Lets wallet-extension players draft without a popup per pick; the web app currently signs with an in-browser key instead          |

The program is Anchor 1.2.2 with `ephemeral-rollups-sdk` 0.20.1 against MagicBlock validator 2.x.

## What's verified

Room 1, played in the browser on devnet: one human, five bots, a two-minute race.

| Step                                | Layer  | Transaction                                                                                                                                                                                          |
| ----------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create room and pay the buy-in      | Solana | [37JvWQ3E…](https://explorer.solana.com/tx/37JvWQ3EZftu6g5rHqBYHyZWgceCSyxqknUA4P15tR2WqisukbDnKTry5Gkx5EjnniweXKA5VNhvB1XYcSCLaGqQ?cluster=devnet)                                                  |
| Seat five bots                      | Solana | [Kyi8EQFv…](https://explorer.solana.com/tx/Kyi8EQFvedpjhybkQ66yT73gPVLcZ7uAxhBkpwL88eYsb6ZME51J36WGzQBJftTxaS6YfZRGMW8gc1CwWVsPgUc?cluster=devnet)                                                   |
| Delegate the room                   | Solana | [HHNrYY5U…](https://explorer.solana.com/tx/HHNrYY5UZxgDGn69xWPdFEFjRahcYf9ejvzBYsVuQp9dypBS5mShmECJPFQsErzPLGZu2RQgNiQ4T6GswzMb8iK?cluster=devnet)                                                   |
| Request VRF                         | Rollup | [2CyK4eAv…](https://explorer.solana.com/tx/2CyK4eAvbm6H6mrTEJj3MG8qHvYUzBFf9NQzeUmcydqwsgjoummDXS7X2DwFwrn23ZVd6RwoGbDvcu2wdqX8SSG5?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| VRF callback deals the pack         | Rollup | [42k9kjA3…](https://explorer.solana.com/tx/42k9kjA3qW6M2yxc3PZhuWkmNVzifga237uripQGL5XVHjpP8fLNjtxLagR6394vimg5GEiVBAWAPUErT8eAkEYB?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Create the Hydra crank              | Rollup | [3u5qGkHq…](https://explorer.solana.com/tx/3u5qGkHqTEYzswWE5mgsDKAZd9crTd1hhRa86YrfaZxQSiDCtHvsEZLadS1vMdVnEMgNsmiLvCPAW48RbMfEmHL5?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Crank tick (bot pick)               | Rollup | [xzJZvwqq…](https://explorer.solana.com/tx/xzJZvwqqbXfMcWL54rXFSEnEehRJW3sT6RZNyyCkck2vvkKRhxhoVKSyQrer32m8Xinx4Yhy2G1PFaM1xneJjB9?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)  |
| Player pick                         | Rollup | [5c4C1B1f…](https://explorer.solana.com/tx/5c4C1B1fcPhLX2uDzNpswNwLbPRYUeAsEk26htpWzqWtdWyGgFRK4B5JM6zp7RopKJRMWYBaS5A5HtyiixSQFr3w?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Cancel crank, commit and undelegate | Rollup | [4BYPouMJ…](https://explorer.solana.com/tx/4BYPouMJPgfcrdXPUukyZB1iCnHwjaDyh7GJ52T9HNx84W7m3BStT6aigRGRufJ847VMMmfroRde6oY34McCd4Xb?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Room returns to Solana              | Solana | [v4nbW9sF…](https://explorer.solana.com/tx/v4nbW9sFRqoA2byAXBmMf85xJiokbQv9ZWqE2C1KusbbVtYWyE491CzcoiEs9Z3FcNopwExMAvmpjwe9YTDRPo9?cluster=devnet)                                                   |
| Pay winner, runner-up and house     | Solana | [4HixeTiW…](https://explorer.solana.com/tx/4HixeTiWoh8KrCCQizDLGg3pzYjWAKrdkt6E7k9KS6Ns2D26jDgNcjjt7441nAbRpPiEQppQsLycEMcyXtfbbpoG?cluster=devnet)                                                  |

`pnpm --filter @bagdraft/scripts smoke` replays the whole lifecycle from the command line and
prints every signature.

## Devnet

| What             | Address                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Program          | [`3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co`](https://explorer.solana.com/address/3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co?cluster=devnet) |
| Config           | `HUgs7kDttYLm9NePrzmGR1YL2QpiZMMjiv1qNB447CmK`                                                                                                    |
| House vault      | `4SXs5P9v9yN6vpC7ijLWCmX4ywsmMcT1vPXD7Kfw72RU`                                                                                                    |
| Test dollar mint | `HpRZorkZpDsnjuuyjueLHP55CGxUZ1g3ADrcrA37X9V4`                                                                                                    |
| Rollup           | `devnet-as.magicblock.app`, validator `MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57`                                                               |

## Repository

| Path                | Contents                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `programs/bagdraft` | Anchor program: instructions, state, the pure draft rules in `logic.rs` with unit tests, oracle reads, and the generated token catalog                 |
| `packages/sdk`      | Typed TypeScript client: PDAs, instruction builders tagged by layer, room views that mirror the program's rules, the token catalog and oracle decoding |
| `app`               | Next.js app: landing, lobby, the live room (draft board, race, results) and the faucet route                                                           |
| `scripts`           | Catalog generation, feed checks, devnet setup and the end-to-end smoke run                                                                             |

## Run it

You need Node 24, pnpm 12, Rust and Anchor 1.2.2.

```bash
pnpm install
cp .env.example app/.env.local   # set FAUCET_SECRET_KEY to enable the faucet
pnpm dev                         # http://localhost:3000, talks to the devnet deployment
```

Program and tests:

```bash
cargo test -p bagdraft           # draft rules, scoring and payouts
pnpm --filter @bagdraft/sdk test # client rules match the program
pnpm build:program               # anchor build, then sync the IDL into the SDK
```

Deploying the program needs a CLI that knows devnet's current features: Anchor 1.2.2 builds
SBPF v3, which the Agave 4.5 CLI deploys.

```bash
pnpm --filter @bagdraft/scripts check:feeds    # every catalog feed is live on the rollup
pnpm --filter @bagdraft/scripts setup:devnet   # mint, config and house vault (idempotent)
pnpm --filter @bagdraft/scripts smoke          # play one full room end to end
```

## Status

Devnet only, test funds only, not audited. Before mainnet: an audit, the upgrade authority on a
multisig, a refund path for rooms that never fill or never get a VRF callback, and geofencing
where real-money contests are restricted.

## License

[MIT](LICENSE)
