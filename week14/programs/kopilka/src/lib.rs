//! Kopilka — копилка-цель на Solana.
//!
//! Создатель заводит копилку: цель в токенах, дедлайн и получателя. Любой может скинуться.
//! Цель собрана → деньги забирает получатель. Дедлайн прошёл, а цели нет (или создатель
//! отменил сбор) → каждый забирает свой взнос обратно. Деньги лежат на счёте PDA копилки,
//! и никто, кроме программы, распорядиться ими не может.

use anchor_lang::prelude::*;

pub mod error;
pub mod instructions;
pub mod state;

pub use instructions::*;
pub use state::*;

declare_id!("B7qu1F2A44ULvyf8PGaP4PqBFn7DF3pB7ybyc9X5pz27");

#[program]
pub mod kopilka {
    use super::*;

    /// Создать копилку: цель, дедлайн (unix-время), получатель, название.
    pub fn create_jar(ctx: Context<CreateJar>, jar_id: u64, goal: u64, deadline: i64, title: String) -> Result<()> {
        instructions::handle_create_jar(ctx, jar_id, goal, deadline, title)
    }

    /// Скинуться в копилку. Можно несколько раз, взносы суммируются.
    pub fn contribute(ctx: Context<Contribute>, amount: u64) -> Result<()> {
        instructions::handle_contribute(ctx, amount)
    }

    /// Получатель забирает всё, когда цель собрана.
    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        instructions::handle_claim(ctx)
    }

    /// Создатель отменяет сбор, пока цель не собрана: открывается возврат взносов.
    pub fn cancel(ctx: Context<Cancel>) -> Result<()> {
        instructions::handle_cancel(ctx)
    }

    /// Участник забирает свой взнос: после дедлайна без цели или после отмены.
    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        instructions::handle_refund(ctx)
    }
}
