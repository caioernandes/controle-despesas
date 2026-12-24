import type { Expense, ExpenseInput } from '../domain/expense'
import type { Month } from '../domain/month'
import type { YearEntry } from '../domain/totals'

export interface Entry extends YearEntry {
  id: string
  amountEdited: boolean
  paidOn: string | null
  note: string | null
}

export type EntryChange = Pick<Entry, 'amountCents' | 'amountEdited' | 'paidCents' | 'paidOn' | 'note'>

export interface Api {
  listExpenses(): Promise<Expense[]>
  createExpense(input: ExpenseInput): Promise<void>
  /** Não altera o valor padrão: para isso há `changeDefaultAmount`. */
  updateExpense(id: string, input: ExpenseInput): Promise<void>
  changeDefaultAmount(id: string, cents: number | null, from: Month): Promise<void>
  endExpense(id: string, lastMonth: Month): Promise<void>
  deleteExpense(id: string): Promise<void>
  /** Abre os meses que faltam e devolve os lançamentos do intervalo. */
  listEntries(from: Month, to: Month): Promise<Entry[]>
  /** Lançamentos pagos, parciais ou sem cobrança de todas as épocas. */
  listSettled(): Promise<Entry[]>
  updateEntry(id: string, change: EntryChange): Promise<Entry>
}
