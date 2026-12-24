import type { IsoDate } from './month'

export type Status = 'no-amount' | 'no-charge' | 'pending' | 'partial' | 'paid'

export interface Payable {
  /** null = valor do mês ainda não informado. */
  amountCents: number | null
  paidCents: number
  dueDate: IsoDate
}

/** Situação do lançamento (spec 001, seção 3). */
export function statusOf(entry: Payable): Status {
  if (entry.amountCents === null) return 'no-amount'
  if (entry.amountCents === 0) return 'no-charge'
  if (entry.paidCents >= entry.amountCents) return 'paid'
  return entry.paidCents > 0 ? 'partial' : 'pending'
}

/** Vence no próprio dia; só fica vencida a partir do dia seguinte. */
export function isOverdue(entry: Payable, today: IsoDate): boolean {
  const status = statusOf(entry)
  return status !== 'paid' && status !== 'no-charge' && entry.dueDate < today
}

export function remainingCents(entry: Payable): number {
  return Math.max((entry.amountCents ?? 0) - entry.paidCents, 0)
}
