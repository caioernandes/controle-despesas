import { addMonths, monthsBetween, type Month } from './month'

export interface Schedule {
  firstMonth: Month
  /** null = sem data para acabar. */
  lastMonth: Month | null
}

export interface Installments {
  firstMonth: Month
  total: number
  /** Número da parcela em `firstMonth`. */
  first: number
}

export function isActiveIn(schedule: Schedule, month: Month): boolean {
  return month >= schedule.firstMonth && (schedule.lastMonth === null || month <= schedule.lastMonth)
}

/** Mês da última parcela. */
export function lastInstallmentMonth(plan: Installments): Month {
  return addMonths(plan.firstMonth, plan.total - plan.first)
}

/** Número da parcela no mês, ou null se não houver parcela nele. */
export function installmentIn(plan: Installments, month: Month): number | null {
  const number = plan.first + monthsBetween(plan.firstMonth, month)
  return number >= plan.first && number <= plan.total ? number : null
}

export interface Progress {
  paid: number
  left: number
}

/** Mensalidades ou parcelas pagas e restantes no período controlado pelo app. */
export function progress(totalInPeriod: number, paid: number): Progress {
  return { paid, left: Math.max(totalInPeriod - paid, 0) }
}
