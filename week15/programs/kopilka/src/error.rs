use anchor_lang::prelude::*;

#[error_code]
pub enum KopilkaError {
    #[msg("Цель должна быть больше нуля")]
    ZeroGoal,
    #[msg("Дедлайн должен быть в будущем")]
    DeadlineInPast,
    #[msg("Название пустое или длиннее 64 байт")]
    BadTitle,
    #[msg("Сумма должна быть больше нуля")]
    ZeroAmount,
    #[msg("Сбор закрыт")]
    NotOpen,
    #[msg("Дедлайн прошёл — взносы больше не принимаются")]
    DeadlinePassed,
    #[msg("Цель ещё не собрана")]
    GoalNotReached,
    #[msg("Цель уже собрана — отменить или вернуть взнос нельзя")]
    GoalReached,
    #[msg("Возврат ещё недоступен: дедлайн не прошёл и сбор не отменён")]
    RefundNotAvailable,
    #[msg("Это может сделать только получатель")]
    NotBeneficiary,
    #[msg("Это может сделать только создатель")]
    NotCreator,
    #[msg("Переполнение при расчёте")]
    MathOverflow,
}
