use anchor_lang::prelude::*;

pub const JAR_SEED: &[u8] = b"jar";
pub const JAR_VAULT_SEED: &[u8] = b"jar_vault";
pub const CONTRIBUTION_SEED: &[u8] = b"contribution";
pub const MAX_TITLE: usize = 64;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum JarStatus {
    /// Идёт сбор
    Open,
    /// Получатель забрал деньги
    Claimed,
    /// Создатель отменил сбор — идёт возврат
    Cancelled,
}

/// Копилка. PDA: ["jar", creator, jar_id].
#[account]
#[derive(InitSpace)]
pub struct Jar {
    pub creator: Pubkey,
    pub beneficiary: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub jar_id: u64,
    /// Цель в минимальных единицах токена
    pub goal: u64,
    /// Сколько собрано (за вычетом возвратов)
    pub raised: u64,
    pub deadline: i64,
    pub contributors: u32,
    pub status: JarStatus,
    #[max_len(MAX_TITLE)]
    pub title: String,
    pub bump: u8,
    pub vault_bump: u8,
}

/// Взнос одного участника. PDA: ["contribution", jar, contributor].
#[account]
#[derive(InitSpace)]
pub struct Contribution {
    pub jar: Pubkey,
    pub contributor: Pubkey,
    pub amount: u64,
    pub bump: u8,
}

#[event]
pub struct Contributed { pub jar: Pubkey, pub contributor: Pubkey, pub amount: u64, pub raised: u64 }
#[event]
pub struct Claimed { pub jar: Pubkey, pub beneficiary: Pubkey, pub amount: u64 }
#[event]
pub struct Refunded { pub jar: Pubkey, pub contributor: Pubkey, pub amount: u64 }
