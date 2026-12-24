//! Usernames on Solana: a name goes to one wallet, a wallet gets one name, and nobody can
//! take a name for someone else or one that passes for a bot.

use anchor_lang::prelude::Pubkey;
use anchor_lang::{AccountDeserialize, InstructionData, ToAccountMetas};
use bagdraft::constants::{NAME_SEED, PROFILE_SEED};
use bagdraft::error::BagdraftError;
use bagdraft::state::{NameRecord, Profile};
use bagdraft::{accounts, instruction};
use magicsvm::{MagicSVM, TransactionTarget::Base};
use solana_instruction::Instruction;
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;

fn pda(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &bagdraft::ID).0
}

fn start() -> MagicSVM {
    let mut svm = MagicSVM::new();
    let program = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/deploy/bagdraft.so"
    );
    svm.add_program_from_file(bagdraft::ID, program)
        .expect("run `anchor build` first");
    svm
}

fn player(svm: &mut MagicSVM) -> Keypair {
    let player = Keypair::new();
    svm.airdrop(&player.pubkey(), 1_000_000_000).unwrap();
    player
}

fn claim_ix(player: &Pubkey, name: &str) -> Instruction {
    Instruction {
        program_id: bagdraft::ID,
        accounts: accounts::ClaimName {
            player: *player,
            name_record: pda(&[NAME_SEED, name.as_bytes()]),
            profile: pda(&[PROFILE_SEED, player.as_ref()]),
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::ClaimName { name: name.into() }.data(),
    }
}

/// Sends one instruction; a failure comes back as the transaction's error and logs.
fn send(svm: &mut MagicSVM, signer: &Keypair, ix: Instruction) -> Result<(), String> {
    let tx = Transaction::new(
        &[signer],
        Message::new(&[ix], Some(&signer.pubkey())),
        svm.latest_blockhash_for(Base),
    );
    let result = svm.send_transaction_to(Base, tx);
    svm.expire_blockhash_for(Base);
    result
        .map(|_| ())
        .map_err(|failed| format!("{:?} {:#?}", failed.err, failed.meta.logs))
}

fn claim(svm: &mut MagicSVM, player: &Keypair, name: &str) -> Result<(), String> {
    send(svm, player, claim_ix(&player.pubkey(), name))
}

fn name_of(svm: &MagicSVM, player: &Pubkey) -> Option<String> {
    let account = svm.get_account_for(Base, &pda(&[PROFILE_SEED, player.as_ref()]))?;
    Some(
        Profile::try_deserialize(&mut account.data.as_slice())
            .unwrap()
            .name,
    )
}

fn owner_of(svm: &MagicSVM, name: &str) -> Option<Pubkey> {
    let account = svm.get_account_for(Base, &pda(&[NAME_SEED, name.as_bytes()]))?;
    Some(
        NameRecord::try_deserialize(&mut account.data.as_slice())
            .unwrap()
            .owner,
    )
}

#[test]
fn a_name_belongs_to_one_wallet_and_a_wallet_has_one_name() {
    let mut svm = start();
    let ada = player(&mut svm);
    let bob = player(&mut svm);

    claim(&mut svm, &ada, "santa").unwrap();
    assert_eq!(name_of(&svm, &ada.pubkey()).as_deref(), Some("santa"));
    assert_eq!(owner_of(&svm, "santa"), Some(ada.pubkey()));

    let taken = claim(&mut svm, &bob, "santa").unwrap_err();
    assert!(taken.contains("already in use"), "{taken}");
    let second = claim(&mut svm, &ada, "rudolph").unwrap_err();
    assert!(second.contains("already in use"), "{second}");
    let again = claim(&mut svm, &ada, "santa").unwrap_err();
    assert!(again.contains("already in use"), "{again}");

    // Failed claims leave nothing behind: "rudolph" is still free for Bob.
    assert_eq!(owner_of(&svm, "santa"), Some(ada.pubkey()));
    assert_eq!(owner_of(&svm, "rudolph"), None);
    claim(&mut svm, &bob, "rudolph").unwrap();
    assert_eq!(name_of(&svm, &bob.pubkey()).as_deref(), Some("rudolph"));
}

#[test]
fn nobody_names_someone_else() {
    let mut svm = start();
    let ada = player(&mut svm);
    let bob = player(&mut svm);

    // Bob signs and pays, but aims at Ada's profile.
    let mut aimed = claim_ix(&bob.pubkey(), "loser");
    aimed.accounts[2].pubkey = pda(&[PROFILE_SEED, ada.pubkey().as_ref()]);
    let refused = send(&mut svm, &bob, aimed).unwrap_err();
    assert!(refused.contains("ConstraintSeeds"), "{refused}");

    // The record of another name does not do either.
    let mut swapped = claim_ix(&bob.pubkey(), "loser");
    swapped.accounts[1].pubkey = pda(&[NAME_SEED, b"winner"]);
    let refused = send(&mut svm, &bob, swapped).unwrap_err();
    assert!(refused.contains("ConstraintSeeds"), "{refused}");

    assert_eq!(name_of(&svm, &ada.pubkey()), None);
    assert_eq!(name_of(&svm, &bob.pubkey()), None);
}

#[test]
fn names_that_mislead_are_refused() {
    let mut svm = start();
    let ada = player(&mut svm);
    let code = |error: BagdraftError| format!("Custom({})", u32::from(error));

    for name in ["ab", "0123456789abc", "Santa", "jo e", "zoë"] {
        let refused = claim(&mut svm, &ada, name).unwrap_err();
        assert!(
            refused.contains(&code(BagdraftError::InvalidName)),
            "{name}: {refused}"
        );
    }
    for name in ["bot", "bot_2", "you", "guest", "bagdraft"] {
        let refused = claim(&mut svm, &ada, name).unwrap_err();
        assert!(
            refused.contains(&code(BagdraftError::ReservedName)),
            "{name}: {refused}"
        );
    }
    assert_eq!(name_of(&svm, &ada.pubkey()), None);
    claim(&mut svm, &ada, "0123456789ab").unwrap();
}
