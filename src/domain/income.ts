import type { IsoDate, Month } from './month'
import { parseCents } from './parse'

export interface IncomeInput {
  name: string
  /** De quem é; null = família. */
  ownerId: string | null
  /** Dia fixo; null = último dia útil do mês. */
  payDay: number | null
  defaultAmountCents: number | null
  firstMonth: Month
  lastMonth: Month | null
}
export interface Income extends IncomeInput { id: string }

export interface Receivable {
  /** null = valor do mês ainda não informado; 0 = não entra nada neste mês. */
  amountCents: number | null
  receivedOn: IsoDate | null
  expectedOn: IsoDate
}

export type IncomeStatus = 'no-amount' | 'none' | 'pending' | 'received'

export function incomeStatusOf(entry: Receivable): IncomeStatus {
  if (entry.amountCents === null) return 'no-amount'
  if (entry.amountCents === 0) return 'none'
  return entry.receivedOn ? 'received' : 'pending'
}

export interface IncomeForm {
  name: string
  ownerId: string
  when: 'day' | 'last-business-day'
  payDay: string
  amount: string
  firstMonth: string
  lastMonth: string
  /** Renda de uma vez só: começa e termina no mesmo mês. */
  once: boolean
}

export type IncomeField = 'name' | 'payDay' | 'amount' | 'firstMonth' | 'lastMonth'
export type IncomeFormResult = { ok: true; value: IncomeInput } | { ok: false; field: IncomeField; error: string }

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

export function readIncomeForm(form: IncomeForm): IncomeFormResult {
  const fail = (field: IncomeField, error: string): IncomeFormResult => ({ ok: false, field, error })
  const name = form.name.trim()
  if (!name) return fail('name', 'Informe o nome da renda.')
  const day = /^\d{1,2}$/.test(form.payDay.trim()) ? Number(form.payDay) : 0
  if (form.when === 'day' && (day < 1 || day > 31)) return fail('payDay', 'O dia deve ser de 1 a 31.')
  let defaultAmountCents: number | null = null
  if (form.amount.trim()) {
    const amount = parseCents(form.amount)
    if (!amount.ok) return fail('amount', amount.error)
    defaultAmountCents = amount.cents
  }
  if (!MONTH.test(form.firstMonth)) return fail('firstMonth', 'Informe o mês.')
  const firstMonth = `${form.firstMonth}-01`
  if (!form.once && form.lastMonth && !MONTH.test(form.lastMonth)) return fail('lastMonth', 'O último mês não é válido.')
  const lastMonth = form.once ? firstMonth : form.lastMonth ? `${form.lastMonth}-01` : null
  if (lastMonth && lastMonth < firstMonth) return fail('lastMonth', 'O último mês não pode ser antes do primeiro.')
  return {
    ok: true,
    value: { name, ownerId: form.ownerId || null, payDay: form.when === 'day' ? day : null, defaultAmountCents, firstMonth, lastMonth },
  }
}

