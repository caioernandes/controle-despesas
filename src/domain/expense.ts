import { monthsBetween, type Month } from './month'
import { parseCents } from './parse'
import { lastInstallmentMonth } from './schedule'
import { statusOf, type Payable } from './status'

export const EXPENSE_KINDS = ['card', 'household', 'school', 'loan', 'tax', 'other'] as const
export type ExpenseKind = (typeof EXPENSE_KINDS)[number]

export interface ExpenseInput {
  name: string
  kind: ExpenseKind
  beneficiary: string | null
  dueDay: number
  defaultAmountCents: number | null
  firstMonth: Month
  lastMonth: Month | null
  installmentsTotal: number | null
  firstInstallment: number | null
}

export interface Expense extends ExpenseInput {
  id: string
}

/** Campos do formulário, como digitados. Meses vêm como 'YYYY-MM'. */
export interface ExpenseForm {
  name: string
  kind: ExpenseKind
  beneficiary: string
  dueDay: string
  amount: string
  firstMonth: string
  lastMonth: string
  installmentsTotal: string
  firstInstallment: string
}

export type FormResult = { ok: true; value: ExpenseInput } | { ok: false; error: string }

const fail = (error: string): FormResult => ({ ok: false, error })

function wholeNumber(text: string, min: number, max: number): number | null {
  const clean = text.trim()
  if (!/^\d{1,4}$/.test(clean)) return null
  const value = Number(clean)
  return value >= min && value <= max ? value : null
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

export function readExpenseForm(form: ExpenseForm): FormResult {
  const name = form.name.trim()
  if (!name) return fail('Informe o nome da despesa.')
  const dueDay = wholeNumber(form.dueDay, 1, 31)
  if (dueDay === null) return fail('O dia de vencimento deve ser de 1 a 31.')
  let defaultAmountCents: number | null = null
  if (form.amount.trim()) {
    const amount = parseCents(form.amount)
    if (!amount.ok) return fail(amount.error)
    defaultAmountCents = amount.cents
  }
  if (!MONTH.test(form.firstMonth)) return fail('Informe o primeiro mês.')
  const firstMonth = `${form.firstMonth}-01`
  const base = { name, kind: form.kind, beneficiary: form.beneficiary.trim() || null, dueDay, defaultAmountCents, firstMonth }

  if (form.kind === 'loan') {
    const total = wholeNumber(form.installmentsTotal, 1, 600)
    if (total === null) return fail('Informe o total de parcelas, de 1 a 600.')
    const first = wholeNumber(form.firstInstallment, 1, total)
    if (first === null) return fail(`A parcela do primeiro mês deve ser de 1 a ${total}.`)
    const lastMonth = lastInstallmentMonth({ firstMonth, total, first })
    return { ok: true, value: { ...base, lastMonth, installmentsTotal: total, firstInstallment: first } }
  }

  if (form.lastMonth && !MONTH.test(form.lastMonth)) return fail('O último mês não é válido.')
  const lastMonth = form.lastMonth ? `${form.lastMonth}-01` : null
  if (lastMonth && lastMonth < firstMonth) return fail('O último mês não pode ser antes do primeiro.')
  return { ok: true, value: { ...base, lastMonth, installmentsTotal: null, firstInstallment: null } }
}

export interface PeriodProgress {
  paid: number
  left: number
  /** Soma do que falta pelo valor atual; null sem valor padrão. */
  leftCents: number | null
}

/** Andamento de mensalidade ou financiamento; null quando não há mês final. */
export function periodProgress(expense: ExpenseInput, entries: readonly Payable[]): PeriodProgress | null {
  if (expense.lastMonth === null) return null
  const total = monthsBetween(expense.firstMonth, expense.lastMonth) + 1
  const paid = entries.filter((e) => statusOf(e) === 'paid').length
  const free = entries.filter((e) => statusOf(e) === 'no-charge').length
  const left = Math.max(total - paid - free, 0)
  return { paid, left, leftCents: expense.defaultAmountCents === null ? null : left * expense.defaultAmountCents }
}
