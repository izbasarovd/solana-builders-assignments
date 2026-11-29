use anchor_lang::prelude::*;
use anchor_spl::token_interface::{transfer_checked, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::{error::KopilkaError, state::*};

// ───────────────────────── create_jar ─────────────────────────

#[derive(Accounts)]
#[instruction(jar_id: u64)]
pub struct CreateJar<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    /// CHECK: любой адрес-получатель; хранится в копилке
    pub beneficiary: UncheckedAccount<'info>,
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        init, payer = creator, space = 8 + Jar::INIT_SPACE,
        seeds = [JAR_SEED, creator.key().as_ref(), &jar_id.to_le_bytes()], bump
    )]
    pub jar: Box<Account<'info, Jar>>,
    /// Счёт копилки: токены лежат здесь, распоряжается только PDA копилки.
    #[account(
        init, payer = creator, seeds = [JAR_VAULT_SEED, jar.key().as_ref()], bump,
        token::mint = mint, token::authority = jar, token::token_program = token_program,
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn handle_create_jar(ctx: Context<CreateJar>, jar_id: u64, goal: u64, deadline: i64, title: String) -> Result<()> {
    require!(goal > 0, KopilkaError::ZeroGoal);
    require!(deadline > Clock::get()?.unix_timestamp, KopilkaError::DeadlineInPast);
    require!(!title.trim().is_empty() && title.len() <= MAX_TITLE, KopilkaError::BadTitle);
    let j = &mut ctx.accounts.jar;
    j.creator = ctx.accounts.creator.key();
    j.beneficiary = ctx.accounts.beneficiary.key();
    j.mint = ctx.accounts.mint.key();
    j.vault = ctx.accounts.vault.key();
    j.jar_id = jar_id;
    j.goal = goal;
    j.raised = 0;
    j.deadline = deadline;
    j.contributors = 0;
    j.status = JarStatus::Open;
    j.title = title;
    j.bump = ctx.bumps.jar;
    j.vault_bump = ctx.bumps.vault;
    Ok(())
}

// ───────────────────────── contribute ─────────────────────────

#[derive(Accounts)]
pub struct Contribute<'info> {
    #[account(mut)]
    pub contributor: Signer<'info>,
    #[account(mut, has_one = mint, has_one = vault)]
    pub jar: Box<Account<'info, Jar>>,
    #[account(
        init_if_needed, payer = contributor, space = 8 + Contribution::INIT_SPACE,
        seeds = [CONTRIBUTION_SEED, jar.key().as_ref(), contributor.key().as_ref()], bump
    )]
    pub contribution: Box<Account<'info, Contribution>>,
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::authority = contributor)]
    pub contributor_token_account: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn handle_contribute(ctx: Context<Contribute>, amount: u64) -> Result<()> {
    require!(amount > 0, KopilkaError::ZeroAmount);
    let jar = &ctx.accounts.jar;
    require!(jar.status == JarStatus::Open, KopilkaError::NotOpen);
    require!(Clock::get()?.unix_timestamp < jar.deadline, KopilkaError::DeadlinePassed);

    transfer_checked(
        CpiContext::new(ctx.accounts.token_program.key(), TransferChecked {
            from: ctx.accounts.contributor_token_account.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.vault.to_account_info(),
            authority: ctx.accounts.contributor.to_account_info(),
        }),
        amount,
        ctx.accounts.mint.decimals,
    )?;

    let c = &mut ctx.accounts.contribution;
    let first = c.amount == 0;
    if first {
        c.jar = ctx.accounts.jar.key();
        c.contributor = ctx.accounts.contributor.key();
        c.bump = ctx.bumps.contribution;
    }
    c.amount = c.amount.checked_add(amount).ok_or(KopilkaError::MathOverflow)?;
    let jar = &mut ctx.accounts.jar;
    jar.raised = jar.raised.checked_add(amount).ok_or(KopilkaError::MathOverflow)?;
    if first {
        jar.contributors += 1;
    }
    emit!(Contributed { jar: jar.key(), contributor: c.contributor, amount, raised: jar.raised });
    Ok(())
}

// ───────────────────────── claim ─────────────────────────

#[derive(Accounts)]
pub struct Claim<'info> {
    pub beneficiary: Signer<'info>,
    #[account(mut, has_one = beneficiary @ KopilkaError::NotBeneficiary, has_one = mint, has_one = vault)]
    pub jar: Box<Account<'info, Jar>>,
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::authority = beneficiary)]
    pub beneficiary_token_account: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
}

/// Подпись PDA копилки: seeds ["jar", creator, jar_id, bump].
macro_rules! jar_seeds {
    ($jar:expr, $id:ident) => {
        let $id = $jar.jar_id.to_le_bytes();
    };
}

pub fn handle_claim(ctx: Context<Claim>) -> Result<()> {
    let jar = &ctx.accounts.jar;
    require!(jar.status == JarStatus::Open, KopilkaError::NotOpen);
    require!(jar.raised >= jar.goal, KopilkaError::GoalNotReached);
    let amount = ctx.accounts.vault.amount;
    jar_seeds!(jar, id);
    let seeds: &[&[u8]] = &[JAR_SEED, jar.creator.as_ref(), &id, &[jar.bump]];
    transfer_checked(
        CpiContext::new_with_signer(ctx.accounts.token_program.key(), TransferChecked {
            from: ctx.accounts.vault.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.beneficiary_token_account.to_account_info(),
            authority: ctx.accounts.jar.to_account_info(),
        }, &[seeds]),
        amount,
        ctx.accounts.mint.decimals,
    )?;
    let jar = &mut ctx.accounts.jar;
    jar.status = JarStatus::Claimed;
    emit!(Claimed { jar: jar.key(), beneficiary: jar.beneficiary, amount });
    Ok(())
}

// ───────────────────────── cancel ─────────────────────────

#[derive(Accounts)]
pub struct Cancel<'info> {
    pub creator: Signer<'info>,
    #[account(mut, has_one = creator @ KopilkaError::NotCreator)]
    pub jar: Box<Account<'info, Jar>>,
}

pub fn handle_cancel(ctx: Context<Cancel>) -> Result<()> {
    let jar = &mut ctx.accounts.jar;
    require!(jar.status == JarStatus::Open, KopilkaError::NotOpen);
    require!(jar.raised < jar.goal, KopilkaError::GoalReached);
    jar.status = JarStatus::Cancelled;
    Ok(())
}

// ───────────────────────── refund ─────────────────────────

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(mut)]
    pub contributor: Signer<'info>,
    #[account(mut, has_one = mint, has_one = vault)]
    pub jar: Box<Account<'info, Jar>>,
    /// Закрывается после возврата: рента возвращается участнику, второй раз вернуть нельзя.
    #[account(
        mut, close = contributor, has_one = contributor, has_one = jar,
        seeds = [CONTRIBUTION_SEED, jar.key().as_ref(), contributor.key().as_ref()], bump = contribution.bump
    )]
    pub contribution: Box<Account<'info, Contribution>>,
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::authority = contributor)]
    pub contributor_token_account: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
}

pub fn handle_refund(ctx: Context<Refund>) -> Result<()> {
    let jar = &ctx.accounts.jar;
    let expired = jar.status == JarStatus::Open
        && Clock::get()?.unix_timestamp >= jar.deadline
        && jar.raised < jar.goal;
    require!(jar.status == JarStatus::Cancelled || expired, KopilkaError::RefundNotAvailable);
    let amount = ctx.accounts.contribution.amount;
    jar_seeds!(jar, id);
    let seeds: &[&[u8]] = &[JAR_SEED, jar.creator.as_ref(), &id, &[jar.bump]];
    transfer_checked(
        CpiContext::new_with_signer(ctx.accounts.token_program.key(), TransferChecked {
            from: ctx.accounts.vault.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.contributor_token_account.to_account_info(),
            authority: ctx.accounts.jar.to_account_info(),
        }, &[seeds]),
        amount,
        ctx.accounts.mint.decimals,
    )?;
    let jar = &mut ctx.accounts.jar;
    jar.raised = jar.raised.saturating_sub(amount);
    jar.contributors = jar.contributors.saturating_sub(1);
    emit!(Refunded { jar: jar.key(), contributor: ctx.accounts.contributor.key(), amount });
    Ok(())
}
