import type { ExpenseKind } from '../domain/expense'
import type { Month } from '../domain/month'
import { isOverdue, statusOf, type Payable, type Status } from '../domain/status'

export const KIND_LABEL: Record<ExpenseKind, string> = {
  card: 'Cartão',
  household: 'Conta da casa',
  school: 'Mensalidade escolar',
  loan: 'Financiamento',
  tax: 'Imposto',
  other: 'Outros',
}

export const STATUS_LABEL: Record<Status, string> = {
  'no-amount': 'Sem valor',
  'no-charge': 'Sem cobrança',
  pending: 'A pagar',
  partial: 'Parcial',
  paid: 'Pago',
}

export const STATUS_CLASS: Record<Status, string> = {
  'no-amount': 'bg-idle-bg text-muted',
  'no-charge': 'bg-idle-bg text-muted',
  pending: 'bg-surface text-ink',
  partial: 'bg-warn-bg text-warn',
  paid: 'bg-good-bg text-good',
}

export function statusText(entry: Payable, today: string): string {
  const label = STATUS_LABEL[statusOf(entry)]
  return isOverdue(entry, today) ? `${label} · Vencida` : label
}

const format = (month: Month, options: Intl.DateTimeFormatOptions) =>
  new Date(`${month}T12:00:00Z`).toLocaleDateString('pt-BR', { ...options, timeZone: 'UTC' })

export function monthLabel(month: Month): string {
  const text = format(month, { month: 'long', year: 'numeric' })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function shortMonth(month: Month): string {
  const text = format(month, { month: 'short' }).replace('.', '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const dateLabel = (date: string) => date.split('-').reverse().join('/')
/** Centavos no formato que o próprio campo entende ao ser salvo. */
export const centsToInput = (cents: number | null) =>
  cents === null ? '' : (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
