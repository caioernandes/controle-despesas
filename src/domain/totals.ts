import { semesterOf, type Month } from './month'
import { remainingCents, type Payable } from './status'

export interface Totals {
  totalCents: number
  paidCents: number
  remainingCents: number
  /** Lançamentos sem valor informado, que por isso não entram no total. */
  withoutAmount: number
}

export function sumEntries(entries: readonly Payable[]): Totals {
  const totals: Totals = { totalCents: 0, paidCents: 0, remainingCents: 0, withoutAmount: 0 }
  for (const entry of entries) {
    totals.totalCents += entry.amountCents ?? 0
    totals.paidCents += entry.paidCents
    totals.remainingCents += remainingCents(entry)
    if (entry.amountCents === null) totals.withoutAmount += 1
  }
  return totals
}

export interface YearEntry extends Payable {
  expenseId: string
  month: Month
}

export interface YearTotals {
  byMonth: Map<Month, Totals>
  byExpense: Map<string, Totals>
  semesters: { 1: Totals; 2: Totals }
  year: Totals
}

function groupBy<K>(entries: readonly YearEntry[], key: (entry: YearEntry) => K): Map<K, Totals> {
  const groups = new Map<K, YearEntry[]>()
  for (const entry of entries) {
    const group = groups.get(key(entry))
    if (group) group.push(entry)
    else groups.set(key(entry), [entry])
  }
  return new Map([...groups].map(([k, group]) => [k, sumEntries(group)]))
}

export function yearTotals(entries: readonly YearEntry[]): YearTotals {
  return {
    byMonth: groupBy(entries, (e) => e.month),
    byExpense: groupBy(entries, (e) => e.expenseId),
    semesters: {
      1: sumEntries(entries.filter((e) => semesterOf(e.month) === 1)),
      2: sumEntries(entries.filter((e) => semesterOf(e.month) === 2)),
    },
    year: sumEntries(entries),
  }
}
