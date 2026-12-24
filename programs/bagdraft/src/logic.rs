//! Pure game rules: the deal, the snake order, auto-picks, scoring and payouts.
//! No account access here, so every rule is unit tested on the host.

use solana_sha256_hasher::hashv;

use crate::catalog::{TIER_COUNT, TIER_SIZE};
use crate::constants::{
    BOT_PREFIX, BPS, EMPTY, MAX_NAME_LENGTH, MIN_NAME_LENGTH, PACK_PER_TIER, PACK_SIZE,
    RESERVED_NAMES, RUNNER_UP_SHARE_BPS, SCORE_SCALE, SEATS, WINNER_SHARE_BPS,
};

/// Deterministic stream of numbers derived from a VRF output.
struct Stream {
    seed: [u8; 32],
    counter: u64,
}

impl Stream {
    fn new(seed: &[u8; 32], domain: u64) -> Self {
        Self {
            seed: *seed,
            counter: domain << 32,
        }
    }

    fn below(&mut self, bound: usize) -> usize {
        let hash = hashv(&[&self.seed, &self.counter.to_le_bytes()]).to_bytes();
        self.counter += 1;
        let mut word = [0u8; 8];
        word.copy_from_slice(&hash[..8]);
        // The bias of `% bound` is below 2^-59 for bounds this small.
        (u64::from_le_bytes(word) % bound as u64) as usize
    }
}

/// Deals the pack (`PACK_PER_TIER` distinct tokens from each tier, grouped by tier)
/// and the first-round pick order (a permutation of the seats).
pub fn deal(randomness: &[u8; 32]) -> ([u8; PACK_SIZE], [u8; SEATS]) {
    let mut stream = Stream::new(randomness, 0);

    let mut pack = [EMPTY; PACK_SIZE];
    for tier in 0..TIER_COUNT {
        let mut pool: [u8; TIER_SIZE] = core::array::from_fn(|i| (tier * TIER_SIZE + i) as u8);
        for i in 0..PACK_PER_TIER {
            let j = i + stream.below(TIER_SIZE - i);
            pool.swap(i, j);
        }
        let start = tier * PACK_PER_TIER;
        pack[start..start + PACK_PER_TIER].copy_from_slice(&pool[..PACK_PER_TIER]);
    }

    let mut order: [u8; SEATS] = core::array::from_fn(|i| i as u8);
    for i in (1..SEATS).rev() {
        let j = stream.below(i + 1);
        order.swap(i, j);
    }

    (pack, order)
}

/// Tier of a pack slot. The pack is grouped by tier.
pub fn slot_tier(slot: u8) -> usize {
    slot as usize / PACK_PER_TIER
}

/// Seat on the clock at `pick_no`. Even rounds follow `order`, odd rounds reverse it.
pub fn seat_for_pick(order: &[u8; SEATS], pick_no: usize) -> usize {
    let round = pick_no / SEATS;
    let position = pick_no % SEATS;
    let index = if round % 2 == 0 {
        position
    } else {
        SEATS - 1 - position
    };
    order[index] as usize
}

pub fn is_taken(picks: &[u8; PACK_SIZE], slot: u8) -> bool {
    picks.contains(&slot)
}

/// Pack slots a seat has drafted so far.
pub fn seat_slots<'a>(
    order: &'a [u8; SEATS],
    picks: &'a [u8; PACK_SIZE],
    seat: usize,
) -> impl Iterator<Item = u8> + 'a {
    (0..PACK_SIZE)
        .filter(move |&pick| picks[pick] != EMPTY && seat_for_pick(order, pick) == seat)
        .map(move |pick| picks[pick])
}

/// The pick the crank makes for a bot or a player who ran out of time: an open slot
/// from a tier the seat does not hold yet, otherwise any open slot. The scan starts
/// at a point derived from the deal, so auto-picks vary between rooms.
pub fn auto_pick(
    order: &[u8; SEATS],
    picks: &[u8; PACK_SIZE],
    pick_no: usize,
    randomness: &[u8; 32],
) -> Option<u8> {
    let seat = seat_for_pick(order, pick_no);
    let mut held = [false; TIER_COUNT];
    for slot in seat_slots(order, picks, seat) {
        held[slot_tier(slot)] = true;
    }

    let start = Stream::new(randomness, 1 + pick_no as u64).below(PACK_SIZE);
    for prefer_new_tier in [true, false] {
        for offset in 0..PACK_SIZE {
            let slot = ((start + offset) % PACK_SIZE) as u8;
            if is_taken(picks, slot) || (prefer_new_tier && held[slot_tier(slot)]) {
                continue;
            }
            return Some(slot);
        }
    }
    None
}

/// Return of one pick in parts per million, from two raw prices of the same feed.
pub fn pick_return(entry: i64, exit: i64) -> Option<i64> {
    if entry <= 0 || exit <= 0 {
        return None;
    }
    let change = (exit as i128 - entry as i128).checked_mul(SCORE_SCALE)?;
    i64::try_from(change / entry as i128).ok()
}

/// Bag return per seat: the sum of its picks' returns, with the captain's return
/// counted twice. `captains[seat]` is a pack slot, or `EMPTY` for no captain.
pub fn bag_scores(
    order: &[u8; SEATS],
    picks: &[u8; PACK_SIZE],
    captains: &[u8; SEATS],
    entry: &[i64; PACK_SIZE],
    exit: &[i64; PACK_SIZE],
) -> Option<[i64; SEATS]> {
    let mut scores = [0i64; SEATS];
    for (pick, &slot) in picks.iter().enumerate() {
        if slot == EMPTY {
            return None;
        }
        let seat = seat_for_pick(order, pick);
        let change = pick_return(entry[slot as usize], exit[slot as usize])?;
        let weight = if captains[seat] == slot { 2 } else { 1 };
        scores[seat] = scores[seat].checked_add(change.checked_mul(weight)?)?;
    }
    Some(scores)
}

/// Whether `slot` was drafted by `seat`.
pub fn owns_slot(order: &[u8; SEATS], picks: &[u8; PACK_SIZE], seat: usize, slot: u8) -> bool {
    seat_slots(order, picks, seat).any(|owned| owned == slot)
}

/// The captain each seat plays with: its sealed choice if it owns that slot, otherwise
/// its first-round pick. Bots never seal, so they always play with that one.
pub fn resolve_captains(
    order: &[u8; SEATS],
    picks: &[u8; PACK_SIZE],
    sealed: &[u8; SEATS],
) -> [u8; SEATS] {
    core::array::from_fn(|seat| {
        if owns_slot(order, picks, seat, sealed[seat]) {
            sealed[seat]
        } else {
            seat_slots(order, picks, seat).next().unwrap_or(EMPTY)
        }
    })
}

/// Winner and runner-up. Ties go to the seat that drafted later in the first round,
/// which compensates the weaker draft position.
pub fn rank(scores: &[i64; SEATS], order: &[u8; SEATS]) -> (u8, u8) {
    let position = |seat: usize| order.iter().position(|&s| s as usize == seat).unwrap_or(0);
    let better = |a: usize, b: usize| {
        scores[a] > scores[b] || (scores[a] == scores[b] && position(a) > position(b))
    };

    let mut winner = 0;
    for seat in 1..SEATS {
        if better(seat, winner) {
            winner = seat;
        }
    }
    let mut runner_up = if winner == 0 { 1 } else { 0 };
    for seat in 0..SEATS {
        if seat != winner && better(seat, runner_up) {
            runner_up = seat;
        }
    }
    (winner as u8, runner_up as u8)
}

/// Splits the pot into (winner, runner-up, house). The house share absorbs rounding,
/// so the three always add up to the pot exactly.
pub fn payouts(pot: u64) -> Option<(u64, u64, u64)> {
    let share = |bps: u64| u64::try_from(pot as u128 * bps as u128 / BPS as u128).ok();
    let winner = share(WINNER_SHARE_BPS)?;
    let runner_up = share(RUNNER_UP_SHARE_BPS)?;
    let house = pot.checked_sub(winner)?.checked_sub(runner_up)?;
    Some((winner, runner_up, house))
}

/// Whether a username has the right length and only `a-z`, `0-9` and `_`. One spelling per
/// name and no look-alike letters, so that two names never read the same.
pub fn is_well_formed_name(name: &str) -> bool {
    (MIN_NAME_LENGTH..=MAX_NAME_LENGTH).contains(&name.len())
        && name
            .bytes()
            .all(|byte| matches!(byte, b'a'..=b'z' | b'0'..=b'9' | b'_'))
}

/// Whether a username could pass for a bot, for the viewer's own seat or for the game.
pub fn is_reserved_name(name: &str) -> bool {
    name.starts_with(BOT_PREFIX) || RESERVED_NAMES.contains(&name)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seed(byte: u8) -> [u8; 32] {
        [byte; 32]
    }

    fn full_auto_draft(randomness: &[u8; 32]) -> ([u8; SEATS], [u8; PACK_SIZE]) {
        let (_, order) = deal(randomness);
        let mut picks = [EMPTY; PACK_SIZE];
        for pick in 0..PACK_SIZE {
            picks[pick] = auto_pick(&order, &picks, pick, randomness).unwrap();
        }
        (order, picks)
    }

    #[test]
    fn deal_takes_distinct_tokens_from_each_tier() {
        for byte in 0..32 {
            let (pack, order) = deal(&seed(byte));
            for (slot, &token) in pack.iter().enumerate() {
                assert_eq!(token as usize / TIER_SIZE, slot_tier(slot as u8));
            }
            let mut tokens = pack.to_vec();
            tokens.sort_unstable();
            tokens.dedup();
            assert_eq!(tokens.len(), PACK_SIZE);

            let mut seats = order.to_vec();
            seats.sort_unstable();
            assert_eq!(seats, (0..SEATS as u8).collect::<Vec<_>>());
        }
    }

    #[test]
    fn deal_depends_on_randomness() {
        assert_ne!(deal(&seed(1)), deal(&seed(2)));
        assert_eq!(deal(&seed(7)), deal(&seed(7)));
    }

    #[test]
    fn order_snakes_every_round() {
        let order = [3, 0, 5, 1, 4, 2];
        let drafted: Vec<usize> = (0..PACK_SIZE)
            .map(|pick| seat_for_pick(&order, pick))
            .collect();
        assert_eq!(
            drafted,
            [3, 0, 5, 1, 4, 2, 2, 4, 1, 5, 0, 3, 3, 0, 5, 1, 4, 2]
        );
    }

    #[test]
    fn auto_draft_fills_every_bag_once_per_tier() {
        for byte in 0..64 {
            let randomness = seed(byte);
            let (order, picks) = full_auto_draft(&randomness);
            assert!(picks.iter().all(|&slot| slot != EMPTY));
            let mut unique = picks.to_vec();
            unique.sort_unstable();
            unique.dedup();
            assert_eq!(unique.len(), PACK_SIZE);

            for seat in 0..SEATS {
                let mut tiers: Vec<usize> =
                    seat_slots(&order, &picks, seat).map(slot_tier).collect();
                assert_eq!(tiers.len(), crate::constants::ROUNDS);
                tiers.sort_unstable();
                tiers.dedup();
                assert!(!tiers.is_empty());
            }
        }
    }

    #[test]
    fn auto_pick_prefers_a_missing_tier() {
        let order = [0, 1, 2, 3, 4, 5];
        let mut picks = [EMPTY; PACK_SIZE];
        // Seat 0 took a blue chip (slot 0) at pick 0; it is on the clock again at pick 11.
        picks[0] = 0;
        for (pick, slot) in (1..11).zip([6, 12, 1, 7, 13, 2, 8, 14, 3, 9]) {
            picks[pick] = slot;
        }
        let slot = auto_pick(&order, &picks, 11, &seed(9)).unwrap();
        assert_ne!(slot_tier(slot), 0);
        assert!(!is_taken(&picks, slot));
    }

    #[test]
    fn pick_return_is_in_ppm() {
        assert_eq!(pick_return(100, 101), Some(10_000));
        assert_eq!(pick_return(200, 150), Some(-250_000));
        assert_eq!(pick_return(0, 150), None);
        assert_eq!(pick_return(i64::MAX, i64::MAX), Some(0));
    }

    #[test]
    fn bag_scores_sum_each_seats_picks() {
        let (order, picks) = full_auto_draft(&seed(3));
        let entry = [1_000; PACK_SIZE];
        let mut exit = [1_000; PACK_SIZE];
        exit[picks[0] as usize] = 1_100;
        let scores = bag_scores(&order, &picks, &[EMPTY; SEATS], &entry, &exit).unwrap();
        let first = seat_for_pick(&order, 0);
        for seat in 0..SEATS {
            assert_eq!(scores[seat], if seat == first { 100_000 } else { 0 });
        }

        let mut captains = [EMPTY; SEATS];
        captains[first] = picks[0];
        let scores = bag_scores(&order, &picks, &captains, &entry, &exit).unwrap();
        assert_eq!(scores[first], 200_000);
    }

    #[test]
    fn captains_resolve_per_seat() {
        let randomness = seed(5);
        let (order, picks) = full_auto_draft(&randomness);
        let decided = seat_for_pick(&order, 0);
        let undecided = seat_for_pick(&order, 1);
        let mine: Vec<u8> = seat_slots(&order, &picks, decided).collect();
        let theirs: Vec<u8> = seat_slots(&order, &picks, undecided).collect();

        let mut sealed = [EMPTY; SEATS];
        sealed[decided] = mine[2];
        let captains = resolve_captains(&order, &picks, &sealed);
        assert_eq!(captains[decided], mine[2]);
        assert_eq!(captains[undecided], theirs[0]);

        // A sealed slot the seat does not own counts as no choice.
        sealed[decided] = theirs[1];
        let captains = resolve_captains(&order, &picks, &sealed);
        assert_eq!(captains[decided], mine[0]);
    }

    #[test]
    fn bag_scores_need_a_complete_draft() {
        let order = [0, 1, 2, 3, 4, 5];
        let picks = [EMPTY; PACK_SIZE];
        let captains = [EMPTY; SEATS];
        assert!(bag_scores(&order, &picks, &captains, &[1; PACK_SIZE], &[1; PACK_SIZE]).is_none());
    }

    #[test]
    fn rank_breaks_ties_toward_the_later_draft_position() {
        let order = [2, 0, 1, 3, 4, 5];
        assert_eq!(rank(&[5, 9, 1, 9, 0, -3], &order), (3, 1));
        assert_eq!(rank(&[0; SEATS], &order), (5, 4));
        assert_eq!(rank(&[7, 1, 1, 1, 1, 1], &order), (0, 5));
    }

    #[test]
    fn names_are_short_and_have_one_spelling() {
        for name in ["ada", "santa_24", "0123456789ab", "___"] {
            assert!(is_well_formed_name(name), "{name}");
        }
        for name in [
            "",
            "ab",
            "0123456789abc",
            "Santa",
            "jo e",
            "a-b",
            "zoë",
            "bob\n",
            "аda",
        ] {
            assert!(!is_well_formed_name(name), "{name}");
        }
    }

    #[test]
    fn names_cannot_pass_for_someone_else() {
        for name in ["bot", "bot1", "bot_2", "you", "guest", "bagdraft"] {
            assert!(is_reserved_name(name), "{name}");
        }
        for name in ["robot", "youssef", "guest_1", "santa"] {
            assert!(!is_reserved_name(name), "{name}");
        }
    }

    #[test]
    fn payouts_add_up_to_the_pot() {
        for pot in [0, 1, 7, 120_000_000, 999_999_999, u64::MAX] {
            let (winner, runner_up, house) = payouts(pot).unwrap();
            assert_eq!(
                winner as u128 + runner_up as u128 + house as u128,
                pot as u128
            );
        }
        assert_eq!(
            payouts(120_000_000),
            Some((84_000_000, 30_000_000, 6_000_000))
        );
    }
}
