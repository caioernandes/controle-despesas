import type { Receivable } from './income'
import { monthsOfYear, semesterOf, type IsoDate, type Month } from './month'
import { slotPayDate, type Part, type Slot } from './parts'
import { statusOf, type Payable } from './status'
import { hasAmount, sumEntries, type Totals } from './totals'

/** Despesa de um mês, já com o mês e a parte em que conta. */
export interface Bill extends Payable { expenseId: string; slot: Slot }
/** Renda de um mês, já com o mês e a parte em que conta. */
export interface Earning extends Receivable { ownerId: string | null; slot: Slot }

export interface IncomeTotals {
  totalCents: number
  receivedCents: number
  pendingCents: number
  withoutAmount: number
  count: number
}

export function sumIncome(entries: readonly Receivable[]): IncomeTotals {
  const totals: IncomeTotals = { totalCents: 0, receivedCents: 0, pendingCents: 0, withoutAmount: 0, count: entries.length }
  for (const { amountCents, receivedOn } of entries) {
    totals.totalCents += amountCents ?? 0
    if (receivedOn) totals.receivedCents += amountCents ?? 0
    else totals.pendingCents += amountCents ?? 0
    if (amountCents === null) totals.withoutAmount += 1
  }
  return totals
}

export interface Balance {
  income: IncomeTotals
  expenses: Totals
  balanceCents: number
  /** Falta algum valor: a sobra ainda não é definitiva. */
  incomplete: boolean
  /** Sem nenhuma renda informada, a sobra não quer dizer nada. */
  known: boolean
}

export function balanceOf(bills: readonly Bill[], earnings: readonly Earning[]): Balance {
  const income = sumIncome(earnings)
  const expenses = sumEntries(bills)
  return {
    income,
    expenses,
    balanceCents: income.totalCents - expenses.totalCents,
    incomplete: income.withoutAmount + expenses.withoutAmount > 0,
    known: hasAmount(income),
  }
}

export function monthBalance(month: Month, bills: readonly Bill[], earnings: readonly Earning[]): Balance {
  const here = (item: { slot: Slot }) => item.slot.month === month
  return balanceOf(bills.filter(here), earnings.filter(here))
}

export interface PartBalance extends Balance {
  slot: Slot
  payDate: IsoDate
  /** Renda de cada pessoa, na ordem em que aparece. */
  byOwner: [ownerId: string | null, cents: number][]
}

export function partBalance<B extends Bill, E extends Earning>(slot: Slot, bills: readonly B[], earnings: readonly E[]): PartBalance {
  const here = (item: { slot: Slot }) => item.slot.month === slot.month && item.slot.part === slot.part
  const own = earnings.filter(here)
  const byOwner = new Map<string | null, number>()
  for (const e of own) if (e.amountCents) byOwner.set(e.ownerId, (byOwner.get(e.ownerId) ?? 0) + e.amountCents)
  return { ...balanceOf(bills.filter(here), own), slot, payDate: slotPayDate(slot), byOwner: [...byOwner] }
}

export function partBalances(month: Month, bills: readonly Bill[], earnings: readonly Earning[]): [PartBalance, PartBalance] {
  const of = (part: Part) => partBalance({ month, part }, bills, earnings)
  return [of(1), of(2)]
}

/** Falta dinheiro nesta parte, mas a sobra da outra paga a diferença. */
export function isCoveredBy(part: Balance, other: Balance): boolean {
  return part.balanceCents < 0 && other.known && part.balanceCents + other.balanceCents >= 0
}

/** Conta ainda não paga que vence antes de o salário da sua parte cair. */
export function isDueBeforePay(bill: Bill): boolean {
  const status = statusOf(bill)
  return status !== 'paid' && status !== 'no-charge' && bill.dueDate < slotPayDate(bill.slot)
}

export interface YearBalance {
  byMonth: Map<Month, Balance>
  semesters: { 1: Balance; 2: Balance }
  year: Balance
}

export function yearBalance(year: number, bills: readonly Bill[], earnings: readonly Earning[]): YearBalance {
  const months = monthsOfYear(year)
  const over = (included: (month: Month) => boolean) => {
    const here = (item: { slot: Slot }) => months.includes(item.slot.month) && included(item.slot.month)
    return balanceOf(bills.filter(here), earnings.filter(here))
  }
  return {
    byMonth: new Map(months.map((m) => [m, over((x) => x === m)])),
    semesters: { 1: over((m) => semesterOf(m) === 1), 2: over((m) => semesterOf(m) === 2) },
    year: over(() => true),
  }
}

export function balanceLabel(balanceCents: number, month: Month, currentMonth: Month): string {
  const past = month < currentMonth
  if (balanceCents < 0) return past ? 'Faltou' : 'Vai faltar'
  return past ? 'Sobrou' : 'Deve sobrar'
}
