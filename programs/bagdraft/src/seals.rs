//! The sealed-captain account's privacy on the TEE rollup.
//!
//! `Seals` gets an ER-local permission that is private with no members: the TEE refuses
//! every RPC read of it, including ours. The program itself can still read it, which is
//! how the opening bell reveals the captains. The permission is closed before the account
//! leaves the rollup.

use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::access_control::instructions::{
    CloseEphemeralPermissionCpi, CreateEphemeralPermissionCpi,
};
use ephemeral_rollups_sdk::access_control::structs::{EphemeralMembersArgs, EphemeralPermission};
use ephemeral_rollups_sdk::consts::PERMISSION_PROGRAM_ID;
use ephemeral_rollups_sdk::magic_accounts::rent as magic_account_rent;

use crate::constants::SEALS_SEED;

/// Rollup rent of a permission with no extra members; the seals account pays it.
pub fn permission_rent() -> u64 {
    magic_account_rent(EphemeralPermission::size_of(0) as u32)
}

pub struct PermissionAccounts<'a, 'info> {
    pub seals: &'a AccountInfo<'info>,
    pub room: Pubkey,
    pub seals_bump: u8,
    pub permission: &'a AccountInfo<'info>,
    pub permission_program: &'a AccountInfo<'info>,
    pub magic_vault: &'a AccountInfo<'info>,
    pub magic_program: &'a AccountInfo<'info>,
}

impl PermissionAccounts<'_, '_> {
    fn exists(&self) -> bool {
        *self.permission.owner == PERMISSION_PROGRAM_ID && !self.permission.data_is_empty()
    }

    /// Makes the seals private to everyone. Idempotent.
    pub fn seal(&self) -> Result<()> {
        if self.exists() {
            return Ok(());
        }
        CreateEphemeralPermissionCpi {
            permissioned_account: self.seals.clone(),
            permission: self.permission.clone(),
            payer: self.seals.clone(),
            vault: self.magic_vault.clone(),
            magic_program: self.magic_program.clone(),
            permission_program: self.permission_program.clone(),
            args: EphemeralMembersArgs {
                is_private: true,
                members: vec![],
            },
        }
        .invoke_signed(&[&[SEALS_SEED, self.room.as_ref(), &[self.seals_bump]]])?;
        Ok(())
    }

    /// Closes the permission, refunding its rent to the seals. Idempotent.
    pub fn unseal(&self) -> Result<()> {
        if !self.exists() {
            return Ok(());
        }
        CloseEphemeralPermissionCpi {
            permissioned_account: self.seals.clone(),
            permission: self.permission.clone(),
            payer: self.seals.clone(),
            authority: self.seals.clone(),
            vault: self.magic_vault.clone(),
            magic_program: self.magic_program.clone(),
            permission_program: self.permission_program.clone(),
            authority_is_signer: false,
        }
        .invoke_signed(&[&[SEALS_SEED, self.room.as_ref(), &[self.seals_bump]]])?;
        Ok(())
    }
}
