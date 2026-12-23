//! A full six-seat room on MagicSVM: Solana and the Ephemeral Rollup in one process.
//!
//! Two humans and four bots buy in on the base layer, the room and its seals are delegated,
//! VRF deals the pack, and the test plays Hydra cranker for the room's `tick`. Player A
//! drafts and seals a captain through a session key, player B never moves and is auto-picked
//! by the crank. The oracle feeds are set so that A wins only because of the captain. The room
//! commits back to Solana and the payouts must match the pot exactly.
//!
//! Build the program first (`anchor build --ignore-keys`), then run `cargo +stable test` here,
//! or run `pnpm test:magicsvm` from the repository root.

use anchor_lang::prelude::{pubkey, Pubkey};
use anchor_lang::{AccountDeserialize, AccountSerialize, InstructionData, ToAccountMetas};
use anchor_spl::token::spl_token;
use bagdraft::catalog::CATALOG;
use bagdraft::constants::{
    CAPTAIN_LOCK_SECONDS, CONFIG_SEED, CRANK_SEED, EMPTY, HOUSE_SEED, HYDRA_MAGIC_PROGRAM_ID,
    HYDRA_MAGIC_VAULT_ID, PACK_SIZE, ROOM_SEED, SEALS_SEED, SEATS, VAULT_SEED,
};
use bagdraft::instructions::ConfigParams;
use bagdraft::logic::seat_for_pick;
use bagdraft::oracle::PRICE_ORACLE_PROGRAM_ID;
use bagdraft::state::{Room, RoomState, Seals};
use bagdraft::{accounts, instruction};
use ephemeral_rollups_sdk::access_control::structs::EphemeralPermission;
use ephemeral_rollups_sdk::consts::{MAGIC_CONTEXT_ID, PERMISSION_PROGRAM_ID};
use ephemeral_rollups_sdk::cpi::DELEGATION_PROGRAM_ID;
use ephemeral_rollups_sdk::crank::hydra::find_ephemeral_crank_pda;
use ephemeral_rollups_sdk::pda::{
    delegate_buffer_pda_from_delegated_account_and_owner_program,
    delegation_metadata_pda_from_delegated_account, delegation_record_pda_from_delegated_account,
};
use ephemeral_rollups_sdk::vrf::consts::{
    program_identity_pubkey, DEFAULT_EPHEMERAL_QUEUE, VRF_PROGRAM_ID,
};
use magicsvm::{MagicSVM, TransactionTarget};
use pyth_solana_receiver_sdk::price_update::{PriceFeedMessage, PriceUpdateV2, VerificationLevel};
use solana_clock::Clock;
use solana_instruction::{AccountMeta, Instruction};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_program_pack::Pack;
use solana_signer::Signer;
use solana_transaction::Transaction;

use TransactionTarget::{Base, Ephemeral};

const INSTRUCTIONS_SYSVAR: Pubkey = pubkey!("Sysvar1nstructions1111111111111111111111111");
const SLOT_HASHES_SYSVAR: Pubkey = pubkey!("SysvarS1otHashes111111111111111111111111111");

const BUY_IN: u64 = 20_000_000;
const PICK_SECONDS: u8 = 8;
const BOT_PICK_SECONDS: u8 = 2;
const MATCH_SECONDS: u32 = 60;
const SESSION_PROGRAM_ID: Pubkey = session_keys::ID;
const START_TIME: i64 = 1_800_000_000;
const ENTRY_PRICE: i64 = 1_000_000;

const SEAT_A: usize = 0;
const SEAT_B: usize = 1;
/// The bot whose bag beats player A unless A's captain counts twice.
const RIVAL: usize = 2;

struct Game {
    svm: MagicSVM,
    admin: Keypair,
    mint: Pubkey,
    room: Pubkey,
    seals: Pubkey,
    vault: Pubkey,
    house: Pubkey,
    crank: Pubkey,
}

impl Game {
    fn send(&mut self, target: TransactionTarget, signers: &[&Keypair], ixs: &[Instruction]) {
        let tx = Transaction::new(
            signers,
            Message::new(ixs, Some(&signers[0].pubkey())),
            self.svm.latest_blockhash_for(target),
        );
        if let Err(failed) = self.svm.send_transaction_to(target, tx) {
            panic!(
                "{target:?} transaction failed: {:?}\n{:#?}",
                failed.err, failed.meta.logs
            );
        }
        self.svm.expire_blockhash_for(target);
    }

    fn try_send(
        &mut self,
        target: TransactionTarget,
        signer: &Keypair,
        ixs: &[Instruction],
    ) -> bool {
        let tx = Transaction::new(
            &[signer],
            Message::new(ixs, Some(&signer.pubkey())),
            self.svm.latest_blockhash_for(target),
        );
        let ok = self.svm.send_transaction_to(target, tx).is_ok();
        self.svm.expire_blockhash_for(target);
        ok
    }

    fn now(&self) -> i64 {
        self.svm.ephemeral().get_sysvar::<Clock>().unix_timestamp
    }

    /// Moves both ledgers forward: one slot per elapsed second, at least one. Due VRF
    /// callbacks run on the way.
    fn advance(&mut self, seconds: i64) {
        let clock = self.svm.ephemeral().get_sysvar::<Clock>();
        let results = self.svm.warp_to_slot(clock.slot + seconds.max(1) as u64);
        for result in results {
            if let Err(failed) = result {
                panic!(
                    "scheduled work failed: {:?}\n{:#?}",
                    failed.err, failed.meta.logs
                );
            }
        }
        let mut clock = self.svm.ephemeral().get_sysvar::<Clock>();
        clock.unix_timestamp = clock.unix_timestamp.max(START_TIME) + seconds;
        self.svm.set_sysvar(&clock);
    }

    fn room_on(&self, target: TransactionTarget) -> Room {
        let account = self.svm.get_account_for(target, &self.room).expect("room");
        Room::try_deserialize(&mut account.data.as_slice()).expect("room data")
    }

    fn token_balance(&self, account: &Pubkey) -> u64 {
        let data = self
            .svm
            .get_account_for(Base, account)
            .expect("token account")
            .data;
        u64::from_le_bytes(data[64..72].try_into().unwrap())
    }

    fn fund(&mut self, owner: &Keypair) -> Pubkey {
        self.svm.airdrop(&owner.pubkey(), 2_000_000_000).unwrap();
        let account = Keypair::new();
        let rent = self
            .svm
            .minimum_balance_for_rent_exemption(spl_token::state::Account::LEN);
        let admin = self.admin.insecure_clone();
        self.send(
            Base,
            &[&admin, &account],
            &[
                solana_system_interface::instruction::create_account(
                    &admin.pubkey(),
                    &account.pubkey(),
                    rent,
                    spl_token::state::Account::LEN as u64,
                    &spl_token::ID,
                ),
                spl_token::instruction::initialize_account3(
                    &spl_token::ID,
                    &account.pubkey(),
                    &self.mint,
                    &owner.pubkey(),
                )
                .unwrap(),
                spl_token::instruction::mint_to(
                    &spl_token::ID,
                    &self.mint,
                    &account.pubkey(),
                    &admin.pubkey(),
                    &[],
                    5 * BUY_IN,
                )
                .unwrap(),
            ],
        );
        account.pubkey()
    }

    /// Writes every pack feed on Solana; the rollup reads them as undelegated accounts.
    fn set_prices(&mut self, pack: &[u8; PACK_SIZE], price_of: impl Fn(usize) -> i64) {
        let now = self.now();
        let slot = self.svm.ephemeral().get_sysvar::<Clock>().slot;
        for (slot_index, &token) in pack.iter().enumerate() {
            let feed = CATALOG[token as usize].feed;
            let update = PriceUpdateV2 {
                write_authority: Pubkey::new_unique(),
                verification_level: VerificationLevel::Full,
                price_message: PriceFeedMessage {
                    feed_id: feed.to_bytes(),
                    price: price_of(slot_index),
                    conf: 0,
                    exponent: -8,
                    publish_time: now,
                    prev_publish_time: now,
                    ema_price: price_of(slot_index),
                    ema_conf: 0,
                },
                posted_slot: slot.max(1),
            };
            let mut data = Vec::new();
            update.try_serialize(&mut data).unwrap();
            let lamports = self.svm.minimum_balance_for_rent_exemption(data.len());
            self.svm
                .set_account(
                    feed,
                    solana_account::Account {
                        lamports,
                        data,
                        owner: PRICE_ORACLE_PROGRAM_ID,
                        executable: false,
                        rent_epoch: 0,
                    },
                )
                .unwrap();
        }
    }

    /// What a Hydra cranker sends: `Trigger`, then the crank's scheduled `tick`.
    fn crank_run(&self, pack: &[u8; PACK_SIZE], cranker: &Pubkey) -> Vec<Instruction> {
        let trigger = Instruction::new_with_bytes(
            hydra_api::ephemeral::ID.to_bytes().into(),
            &[hydra_api::ix::TRIGGER],
            vec![
                AccountMeta::new(self.crank, false),
                AccountMeta::new(*cranker, true),
                AccountMeta::new_readonly(INSTRUCTIONS_SYSVAR, false),
            ],
        );
        let mut metas = accounts::Tick {
            room: self.room,
            instructions_sysvar: INSTRUCTIONS_SYSVAR,
            seals: self.seals,
        }
        .to_account_metas(None);
        metas.extend(
            pack.iter()
                .map(|&token| AccountMeta::new_readonly(CATALOG[token as usize].feed, false)),
        );
        let tick = Instruction {
            program_id: bagdraft::ID,
            accounts: metas,
            data: instruction::Tick {}.data(),
        };
        vec![trigger, tick]
    }

    /// Runs the crank once, one slot later.
    fn tick(&mut self, pack: &[u8; PACK_SIZE], seconds: i64) {
        self.advance(seconds);
        let cranker = self.admin.insecure_clone();
        let run = self.crank_run(pack, &cranker.pubkey());
        self.send(Ephemeral, &[&cranker], &run);
    }
}

fn pda(seeds: &[&[u8]], program: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(seeds, program).0
}

#[test]
fn six_seat_room_pays_out_exactly() {
    let manifest = env!("CARGO_MANIFEST_DIR");
    let mut svm = MagicSVM::new();
    svm.add_program_from_file(
        bagdraft::ID,
        format!("{manifest}/../../target/deploy/bagdraft.so"),
    )
    .expect("run `anchor build` first");
    svm.add_program_from_file(
        hydra_api::ephemeral::ID.to_bytes().into(),
        format!("{manifest}/fixtures/hydra_ephemeral.so"),
    )
    .unwrap();
    svm.add_program_from_file(
        SESSION_PROGRAM_ID,
        format!("{manifest}/fixtures/session_keys.so"),
    )
    .unwrap();
    let mut clock = svm.ephemeral().get_sysvar::<Clock>();
    clock.unix_timestamp = START_TIME;
    svm.set_sysvar(&clock);

    let admin = Keypair::new();
    svm.airdrop(&admin.pubkey(), 20_000_000_000).unwrap();
    let mint = Keypair::new();
    let room = pda(&[ROOM_SEED, &0u64.to_le_bytes()], &bagdraft::ID);
    let seals = pda(&[SEALS_SEED, room.as_ref()], &bagdraft::ID);
    let mut game = Game {
        svm,
        mint: mint.pubkey(),
        room,
        seals,
        vault: pda(&[VAULT_SEED, room.as_ref()], &bagdraft::ID),
        house: pda(&[HOUSE_SEED], &bagdraft::ID),
        crank: Pubkey::new_from_array(
            find_ephemeral_crank_pda(&room.to_bytes(), &CRANK_SEED)
                .0
                .to_bytes(),
        ),
        admin,
    };
    let admin = game.admin.insecure_clone();
    let config = pda(&[CONFIG_SEED], &bagdraft::ID);

    // Base: test dollars, config and the house that backs bot seats.
    let mint_rent = game
        .svm
        .minimum_balance_for_rent_exemption(spl_token::state::Mint::LEN);
    game.send(
        Base,
        &[&admin, &mint],
        &[
            solana_system_interface::instruction::create_account(
                &admin.pubkey(),
                &mint.pubkey(),
                mint_rent,
                spl_token::state::Mint::LEN as u64,
                &spl_token::ID,
            ),
            spl_token::instruction::initialize_mint2(
                &spl_token::ID,
                &mint.pubkey(),
                &admin.pubkey(),
                None,
                6,
            )
            .unwrap(),
        ],
    );
    let init = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::InitConfig {
            admin: admin.pubkey(),
            config,
            mint: mint.pubkey(),
            house_vault: game.house,
            token_program: spl_token::ID,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::InitConfig {
            params: ConfigParams {
                buy_in: BUY_IN,
                pick_seconds: PICK_SECONDS,
                bot_pick_seconds: BOT_PICK_SECONDS,
                fill_seconds: 300,
                tick_interval_slots: 1,
            },
        }
        .data(),
    };
    let stock_house = spl_token::instruction::mint_to(
        &spl_token::ID,
        &mint.pubkey(),
        &game.house,
        &admin.pubkey(),
        &[],
        (SEATS as u64 - 2) * BUY_IN,
    )
    .unwrap();
    game.send(Base, &[&admin], &[init, stock_house]);

    // Base: A opens the room, B joins, A fills the other four seats with house bots.
    let player_a = Keypair::new();
    let player_b = Keypair::new();
    let token_a = game.fund(&player_a);
    let token_b = game.fund(&player_b);
    let create = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::CreateRoom {
            creator: player_a.pubkey(),
            config,
            room: game.room,
            vault: game.vault,
            seals: game.seals,
            creator_token: token_a,
            mint: mint.pubkey(),
            token_program: spl_token::ID,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::CreateRoom {
            match_seconds: MATCH_SECONDS,
        }
        .data(),
    };
    game.send(Base, &[&player_a], &[create]);
    let join = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::JoinRoom {
            player: player_b.pubkey(),
            room: game.room,
            vault: game.vault,
            player_token: token_b,
            token_program: spl_token::ID,
        }
        .to_account_metas(None),
        data: instruction::JoinRoom {}.data(),
    };
    game.send(Base, &[&player_b], &[join]);
    let fill = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::FillWithBots {
            caller: player_a.pubkey(),
            config,
            room: game.room,
            vault: game.vault,
            house_vault: game.house,
            token_program: spl_token::ID,
        }
        .to_account_metas(None),
        data: instruction::FillWithBots {}.data(),
    };
    game.send(Base, &[&player_a], &[fill]);
    let pot = SEATS as u64 * BUY_IN;
    assert_eq!(game.token_balance(&game.vault), pot);
    let house_before = game.token_balance(&game.house);
    let a_before = game.token_balance(&token_a);
    let b_before = game.token_balance(&token_b);

    // Base: A opens a 1-hour session; its key drafts for A from here on.
    let session = Keypair::new();
    game.svm.airdrop(&session.pubkey(), 1_000_000_000).unwrap();
    let session_token = pda(
        &[
            b"session_token_v2",
            bagdraft::ID.as_ref(),
            session.pubkey().as_ref(),
            player_a.pubkey().as_ref(),
        ],
        &SESSION_PROGRAM_ID,
    );
    let open_session = Instruction {
        program_id: SESSION_PROGRAM_ID,
        accounts: session_keys::accounts::CreateSessionTokenV2 {
            session_token,
            session_signer: session.pubkey(),
            fee_payer: player_a.pubkey(),
            authority: player_a.pubkey(),
            target_program: bagdraft::ID,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: session_keys::instruction::CreateSessionV2 {
            top_up: Some(false),
            valid_until: Some(START_TIME + 3_600),
            lamports: None,
        }
        .data(),
    };
    game.send(Base, &[&player_a, &session], &[open_session]);

    // Base: the room and its seals move to the rollup validator.
    let start = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::StartRoom {
            payer: admin.pubkey(),
            buffer_room: delegate_buffer_pda_from_delegated_account_and_owner_program(
                &game.room,
                &bagdraft::ID,
            ),
            delegation_record_room: delegation_record_pda_from_delegated_account(&game.room),
            delegation_metadata_room: delegation_metadata_pda_from_delegated_account(&game.room),
            room: game.room,
            buffer_seals: delegate_buffer_pda_from_delegated_account_and_owner_program(
                &game.seals,
                &bagdraft::ID,
            ),
            delegation_record_seals: delegation_record_pda_from_delegated_account(&game.seals),
            delegation_metadata_seals: delegation_metadata_pda_from_delegated_account(&game.seals),
            seals: game.seals,
            owner_program: bagdraft::ID,
            delegation_program: DELEGATION_PROGRAM_ID,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::StartRoom { room_id: 0 }.data(),
    };
    game.send(Base, &[&admin], &[start]);
    assert_eq!(
        game.svm.get_account_for(Base, &game.room).unwrap().owner,
        DELEGATION_PROGRAM_ID
    );

    // Rollup: request VRF; the callback deals the pack and order one slot later.
    let deal = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::Deal {
            payer: admin.pubkey(),
            room: game.room,
            oracle_queue: DEFAULT_EPHEMERAL_QUEUE,
            program_identity: program_identity_pubkey(&bagdraft::ID),
            vrf_program: VRF_PROGRAM_ID,
            slot_hashes: SLOT_HASHES_SYSVAR,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::Deal {}.data(),
    };
    game.send(Ephemeral, &[&admin], &[deal]);
    game.advance(1);
    let dealt = game.room_on(Ephemeral);
    assert_eq!(dealt.state, RoomState::Dealt);
    let pack = dealt.pack;
    let order = dealt.order;
    game.set_prices(&pack, |_| ENTRY_PRICE);

    // Rollup: seal the captains account and create the crank.
    let permission = EphemeralPermission::find_pda(&game.seals).0;
    let start_draft = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::StartDraft {
            payer: admin.pubkey(),
            room: game.room,
            seals: game.seals,
            permission,
            permission_program: PERMISSION_PROGRAM_ID,
            crank: game.crank,
            magic_vault: HYDRA_MAGIC_VAULT_ID,
            magic_program: HYDRA_MAGIC_PROGRAM_ID,
            hydra_program: hydra_api::ephemeral::ID.to_bytes().into(),
        }
        .to_account_metas(None),
        data: instruction::StartDraft {}.data(),
    };
    game.send(Ephemeral, &[&admin], &[start_draft]);
    assert_eq!(game.room_on(Ephemeral).state, RoomState::Drafting);

    // `tick` only runs as the crank's scheduled instruction.
    let direct_tick = game.crank_run(&pack, &admin.pubkey())[1].clone();
    assert!(!game.try_send(Ephemeral, &admin, &[direct_tick]));

    // The draft. A picks the first open slot through the session key and seals its second
    // pick as captain. B never moves: the crank picks for B once B's clock runs out.
    let mut sealed = EMPTY;
    let mut waited_on_b = false;
    loop {
        let current = game.room_on(Ephemeral);
        let pick_no = current.pick_no as usize;
        assert_eq!(
            current.captains, [EMPTY; SEATS],
            "no captain shows before the race"
        );
        if pick_no == PACK_SIZE {
            break;
        }
        match seat_for_pick(&order, pick_no) {
            SEAT_A => {
                let slot = (0..PACK_SIZE as u8)
                    .find(|slot| !current.picks.contains(slot))
                    .unwrap();
                let pick = Instruction {
                    program_id: bagdraft::ID,
                    accounts: accounts::MakePick {
                        signer: session.pubkey(),
                        player: player_a.pubkey(),
                        room: game.room,
                        session_token: Some(session_token),
                    }
                    .to_account_metas(None),
                    data: instruction::Pick { slot }.data(),
                };
                game.send(Ephemeral, &[&session], &[pick]);
                if sealed == EMPTY && pick_no >= SEATS {
                    sealed = slot;
                    let seal = Instruction {
                        program_id: bagdraft::ID,
                        accounts: accounts::SealCaptain {
                            signer: session.pubkey(),
                            player: player_a.pubkey(),
                            room: game.room,
                            seals: game.seals,
                            session_token: Some(session_token),
                        }
                        .to_account_metas(None),
                        data: instruction::SealCaptain { slot }.data(),
                    };
                    game.send(Ephemeral, &[&session], &[seal]);
                    // Nobody outside the permission can read the sealed captain.
                    game.svm.set_authorized_user(None);
                    assert!(game.svm.get_account_for(Ephemeral, &game.seals).is_none());
                }
            }
            SEAT_B => {
                if !waited_on_b {
                    // Before B's clock runs out, the crank leaves B's turn alone.
                    waited_on_b = true;
                    game.tick(&pack, 1);
                    assert_eq!(game.room_on(Ephemeral).pick_no as usize, pick_no);
                }
                game.tick(&pack, i64::from(PICK_SECONDS));
            }
            _ => game.tick(&pack, i64::from(BOT_PICK_SECONDS)),
        }
        assert_eq!(game.room_on(Ephemeral).pick_no as usize, pick_no + 1);
    }

    // Opening bell after the captain lock window, with fresh entry prices.
    game.advance(CAPTAIN_LOCK_SECONDS);
    game.set_prices(&pack, |_| ENTRY_PRICE);
    game.tick(&pack, 0);
    let live = game.room_on(Ephemeral);
    assert_eq!(live.state, RoomState::Live);
    assert_eq!(live.entry_prices, [ENTRY_PRICE; PACK_SIZE]);

    // The bell reveals every captain: A's sealed choice, and the first pick of everyone
    // who sealed nothing.
    let first_pick = |seat: usize| {
        (0..PACK_SIZE)
            .find(|&pick| seat_for_pick(&order, pick) == seat)
            .unwrap()
    };
    for seat in 0..SEATS {
        let expected = match seat {
            SEAT_A => sealed,
            _ => live.picks[first_pick(seat)],
        };
        assert_eq!(live.captains[seat], expected, "captain of seat {seat}");
    }
    assert_ne!(sealed, live.picks[first_pick(SEAT_A)]);

    // From here on nobody can answer what they see: the seals are closed.
    let late_seal = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::SealCaptain {
            signer: session.pubkey(),
            player: player_a.pubkey(),
            room: game.room,
            seals: game.seals,
            session_token: Some(session_token),
        }
        .to_account_metas(None),
        data: instruction::SealCaptain {
            slot: live.picks[first_pick(SEAT_A)],
        }
        .data(),
    };
    assert!(!game.try_send(Ephemeral, &session, &[late_seal]));

    // Final bell. Returns per pick: A +6% on its captain and +1.5% on the rest, B +3.6%,
    // the rival bot flat on its captain and +5% on the rest, other bots -1%. With its
    // first pick as captain A would come second, so the sealed choice decides the winner.
    let drafter = |slot: usize| {
        let pick = live.picks.iter().position(|&s| s as usize == slot).unwrap();
        (seat_for_pick(&order, pick), pick)
    };
    let rival_first = first_pick(RIVAL);
    let exit_price = |slot: usize| match drafter(slot) {
        (SEAT_A, _) if slot == sealed as usize => 1_060_000,
        (SEAT_A, _) => 1_015_000,
        (SEAT_B, _) => 1_036_000,
        (RIVAL, pick) if pick == rival_first => ENTRY_PRICE,
        (RIVAL, _) => 1_050_000,
        _ => 990_000,
    };
    game.advance(i64::from(MATCH_SECONDS));
    game.set_prices(&pack, exit_price);
    game.tick(&pack, 0);
    let ended = game.room_on(Ephemeral);
    assert_eq!(ended.state, RoomState::Ended);
    assert_eq!(ended.captains, live.captains);
    assert_eq!(ended.scores[SEAT_A], 150_000);
    assert_eq!(ended.scores[SEAT_B], 144_000);
    assert_eq!(ended.scores[RIVAL], 100_000);
    assert_eq!(
        (ended.winner as usize, ended.runner_up as usize),
        (SEAT_A, SEAT_B)
    );

    // Rollup: stop the crank, unseal, and commit the room back to Solana.
    let finalize = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::Finalize {
            payer: admin.pubkey(),
            room: game.room,
            seals: game.seals,
            permission,
            permission_program: PERMISSION_PROGRAM_ID,
            crank: game.crank,
            magic_vault: HYDRA_MAGIC_VAULT_ID,
            hydra_program: hydra_api::ephemeral::ID.to_bytes().into(),
            magic_program: HYDRA_MAGIC_PROGRAM_ID,
            magic_context: MAGIC_CONTEXT_ID,
        }
        .to_account_metas(None),
        data: instruction::Finalize {}.data(),
    };
    game.send(Ephemeral, &[&admin], &[finalize]);
    assert_eq!(
        game.svm.get_account_for(Base, &game.room).unwrap().owner,
        bagdraft::ID
    );
    let committed = game.room_on(Base);
    assert_eq!(committed.state, RoomState::Ended);
    assert_eq!(committed.scores, ended.scores);
    let seals_data = game.svm.get_account_for(Base, &game.seals).unwrap().data;
    let committed_seals = Seals::try_deserialize(&mut seals_data.as_slice()).unwrap();
    assert_eq!(committed_seals.captains[SEAT_A], sealed);

    // Base: pay out. 70% to A, 25% to B, the rest to the house, to the last unit.
    let settle = Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::Settle {
            config,
            room: game.room,
            vault: game.vault,
            house_vault: game.house,
            winner_token: Some(token_a),
            runner_up_token: Some(token_b),
            token_program: spl_token::ID,
        }
        .to_account_metas(None),
        data: instruction::Settle {}.data(),
    };
    game.send(Base, &[&admin], &[settle]);
    assert_eq!(game.token_balance(&token_a) - a_before, pot * 70 / 100);
    assert_eq!(game.token_balance(&token_b) - b_before, pot * 25 / 100);
    assert_eq!(
        game.token_balance(&game.house) - house_before,
        pot * 5 / 100
    );
    assert_eq!(game.token_balance(&game.vault), 0);
    assert_eq!(game.room_on(Base).state, RoomState::Settled);
}
