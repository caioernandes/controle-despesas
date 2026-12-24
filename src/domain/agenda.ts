import type { Bill } from './balance'
import { addDays, type IsoDate, type Month } from './month'
import { slotSpan } from './parts'
import { isOverdue, statusOf } from './status'

/** Vencimentos dia a dia, do dia 28 do mês anterior ao 27. Estica se uma conta de fora foi trazida à mão. */
export function dueByDay<B extends Bill>(month: Month, bills: readonly B[]): { date: IsoDate; bills: B[] }[] {
  const own = bills.filter((b) => b.slot.month === month)
  const dates = own.map((b) => b.dueDate)
  const from = [slotSpan({ month, part: 1 })[0], ...dates].reduce((a, b) => (a < b ? a : b))
  const to = [slotSpan({ month, part: 2 })[1], ...dates].reduce((a, b) => (a > b ? a : b))
  const days: { date: IsoDate; bills: B[] }[] = []
  for (let date = from; date <= to; date = addDays(date, 1)) days.push({ date, bills: own.filter((b) => b.dueDate === date) })
  return days
}

export interface Urgency<B> { late: B[]; upcoming: B[]; done: B[] }

const isDone = (bill: Bill) => statusOf(bill) === 'paid' || statusOf(bill) === 'no-charge'

/** Vencidas, a vencer e pagas; "sem cobrança" fica com as pagas. */
export function groupByUrgency<B extends Bill>(bills: readonly B[], today: IsoDate): Urgency<B> {
  const groups: Urgency<B> = { late: [], upcoming: [], done: [] }
  for (const bill of bills) groups[isDone(bill) ? 'done' : isOverdue(bill, today) ? 'late' : 'upcoming'].push(bill)
  return groups
}

/**
 * O que falta resolver no mês mostrado. No mês atual entram também as vencidas de meses anteriores
 * e o que vence até o fim do mês do calendário, mesmo contando no mês seguinte.
 */
export function toSettle<B extends Bill>(month: Month, currentMonth: Month, bills: readonly B[], today: IsoDate): B[] {
  const current = month === currentMonth
  return bills
    .filter((b) => !isDone(b) && (
      b.slot.month === month
      || (current && b.slot.month < month && isOverdue(b, today))
      || (current && b.slot.month > month && b.dueDate.slice(0, 7) <= month.slice(0, 7))
    ))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

/** Busca sem diferenciar acentos nem maiúsculas. */
export function matchesSearch(name: string, query: string): boolean {
  return plain(name).includes(plain(query))
}
