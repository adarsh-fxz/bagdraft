use anchor_lang::prelude::*;

#[error_code]
pub enum BagdraftError {
    #[msg("The room is not in the state this instruction needs")]
    WrongState,
    #[msg("The room is full")]
    RoomFull,
    #[msg("This wallet already has a seat in the room")]
    AlreadySeated,
    #[msg("The room needs every seat filled first")]
    RoomNotFull,
    #[msg("Bots can join only after the fill window, unless the creator asks")]
    FillWindowOpen,
    #[msg("Match length is out of range")]
    InvalidMatchLength,
    #[msg("Timing parameter is out of range")]
    InvalidTiming,
    #[msg("It is not this player's turn")]
    NotYourTurn,
    #[msg("This wallet has no seat in the room")]
    NotSeated,
    #[msg("A captain must be one of the player's own picks")]
    NotYourPick,
    #[msg("That token is not in the pack or was already picked")]
    SlotUnavailable,
    #[msg("The draft is over")]
    DraftOver,
    #[msg("A deal is already pending")]
    DealPending,
    #[msg("Unexpected price feed account")]
    WrongFeed,
    #[msg("The price feed is stale or invalid")]
    StalePrice,
    #[msg("Unexpected crank account")]
    WrongCrank,
    #[msg("Unexpected payout account")]
    WrongPayoutAccount,
    #[msg("The house vault cannot cover the bot seats")]
    HouseUnderfunded,
    #[msg("Only the host can cancel the room this early")]
    CancelTooEarly,
    #[msg("The deal is still within its retry window")]
    AbortTooEarly,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("A username has 3 to 12 lowercase letters, numbers or underscores")]
    InvalidName,
    #[msg("This username is reserved")]
    ReservedName,
}
