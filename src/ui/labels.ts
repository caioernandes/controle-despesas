import type { ExpenseKind } from '../domain/expense'
import { incomeStatusOf, type IncomeStatus, type Receivable } from '../domain/income'
import { daysUntil, type IsoDate, type Month } from '../domain/month'
import type { Part, PayPart, Slot } from '../domain/parts'
import { slotSpan } from '../domain/parts'
import { isOverdue, statusOf, type Payable, type Status } from '../domain/status'

export const KIND_LABEL: Record<ExpenseKind, string> = {
  card: 'Cartão', household: 'Conta da casa', school: 'Mensalidade escolar', loan: 'Financiamento', tax: 'Imposto', other: 'Outros',
}
export const KINDS_LABEL: Record<ExpenseKind, string> = {
  card: 'Cartões', household: 'Contas da casa', school: 'Escola', loan: 'Financiamentos', tax: 'Impostos', other: 'Outros',
}

const STATUS_LABEL: Record<Status, string> = {
  'no-amount': 'Sem valor', 'no-charge': 'Sem cobrança', pending: 'A pagar', partial: 'Parcial', paid: 'Pago',
}
const INCOME_LABEL: Record<IncomeStatus, string> = {
  'no-amount': 'Sem valor', none: 'Sem entrada', pending: 'A receber', received: 'Recebida',
}

export type Tone = 'paid' | 'part' | 'late' | 'due' | 'none'
export interface StatusView { text: string; tone: Tone }

export function statusView(entry: Payable, today: IsoDate): StatusView {
  const status = statusOf(entry)
  const late = isOverdue(entry, today)
  if (status === 'paid') return { text: STATUS_LABEL.paid, tone: 'paid' }
  if (status === 'partial') return { text: late ? 'Parcial, vencida' : 'Parcial', tone: 'part' }
  if (status === 'no-amount') return { text: late ? 'Sem valor, vencida' : 'Sem valor', tone: late ? 'late' : 'none' }
  if (status === 'no-charge') return { text: STATUS_LABEL['no-charge'], tone: 'none' }
  return late ? { text: 'Vencida', tone: 'late' } : { text: STATUS_LABEL.pending, tone: 'due' }
}

export function incomeView(entry: Receivable): StatusView {
  const status = incomeStatusOf(entry)
  return { text: INCOME_LABEL[status], tone: status === 'received' ? 'paid' : status === 'pending' ? 'due' : 'none' }
}

const format = (month: Month, options: Intl.DateTimeFormatOptions) =>
  new Date(`${month}T12:00:00Z`).toLocaleDateString('pt-BR', { ...options, timeZone: 'UTC' })
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export const monthLabel = (month: Month) => capital(format(month, { month: 'long', year: 'numeric' }))
/** Só o nome do mês, para o meio de uma frase. */
export const monthName = (month: Month) => format(month, { month: 'long' })
export const monthTitle = (month: Month) => `${capital(monthName(month))} ${month.slice(0, 4)}`
export const shortMonth = (month: Month) => capital(format(month, { month: 'short' }).replace('.', ''))

export const dateLabel = (date: IsoDate) => date.split('-').reverse().join('/')
export const dayMonth = (date: IsoDate) => `${date.slice(8)}/${date.slice(5, 7)}`

export function relativeDay(date: IsoDate, today: IsoDate): string {
  const days = daysUntil(date, today)
  if (days === 0) return 'hoje'
  if (days === 1) return 'amanhã'
  if (days === -1) return 'ontem'
  return days < 0 ? `há ${-days} dias` : `em ${days} dias`
}
/** "vence em 2 dias", "venceu ontem"; longe de hoje, mostra a data. */
export function dueText(date: IsoDate, today: IsoDate): string {
  const near = Math.abs(daysUntil(date, today)) <= 45
  return `${date < today ? 'venceu' : 'vence'} ${near ? relativeDay(date, today) : `em ${dateLabel(date)}`}`
}

export const PART_LABEL: Record<Part, string> = { 1: 'Salário do fim do mês', 2: 'Salário do dia 20' }
export const PAY_PART_LABEL: Record<PayPart, string> = {
  first: 'Salário do fim do mês anterior', second: 'Salário do dia 20 do mesmo mês', next: 'Salário do fim do mesmo mês',
}
export function spanText(slot: Slot): string {
  const [from, to] = slotSpan(slot)
  return `contas de ${dayMonth(from)} a ${dayMonth(to)}`
}
export const payDayText = (payDay: number | null) => (payDay === null ? 'Último dia útil do mês' : `Todo dia ${payDay}`)

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** Centavos no formato que o próprio campo entende ao ser salvo. */
export const centsToInput = (cents: number | null) =>
  cents === null ? '' : (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
/** Valor sem "R$", para as tabelas. */
export const plainCents = (cents: number) => (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
