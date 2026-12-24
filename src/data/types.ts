import type { Expense, ExpenseInput } from '../domain/expense'
import type { Income, IncomeInput, Receivable } from '../domain/income'
import type { IsoDate, Month } from '../domain/month'
import type { PayPart } from '../domain/parts'
import type { Payable } from '../domain/status'

export interface Member { id: string; name: string }
export interface People { me: string; email: string; members: Member[] }

/** Preenchidos pelo banco: quem registrou, quando, e a versão que evita uma pessoa apagar o que a outra fez. */
interface Stamped { settledBy: string | null; settledAt: string | null; version: number }

export interface Entry extends Payable, Stamped {
  id: string
  expenseId: string
  /** Mês do vencimento. O mês em que a conta entra é calculado em `domain/parts`. */
  month: Month
  amountEdited: boolean
  paidOn: IsoDate | null
  note: string | null
  /** Parte do salário escolhida só para este mês. */
  payPart: PayPart | null
}
export type EntryChange = Pick<Entry, 'amountCents' | 'amountEdited' | 'paidCents' | 'paidOn' | 'note' | 'payPart'>

export interface IncomeEntry extends Receivable, Stamped {
  id: string
  incomeId: string
  month: Month
  /** Dia cadastrado quando o mês foi aberto; null = último dia útil. */
  payDay: number | null
  amountEdited: boolean
  note: string | null
}
export type IncomeEntryChange = Pick<IncomeEntry, 'amountCents' | 'amountEdited' | 'receivedOn' | 'expectedOn' | 'note'>

/** A outra pessoa mudou o lançamento antes: nada foi gravado. */
export class ConflictError<T> extends Error {
  readonly current: T
  constructor(current: T) {
    super('Outra pessoa mudou este lançamento antes de você. Nada foi salvo.')
    this.current = current
  }
}

export interface Api {
  people(): Promise<People>
  /** Só o nome da própria pessoa. */
  saveMyName(name: string): Promise<void>
  /** Até quando vale o convite em aberto; null se não houver. */
  inviteUntil(): Promise<string | null>
  /** Substitui o convite anterior e devolve o código, que não pode ser lido de novo. */
  createInvite(): Promise<string>
  cancelInvite(): Promise<void>
  listExpenses(): Promise<Expense[]>
  createExpense(input: ExpenseInput): Promise<void>
  /** Não altera o valor padrão: para isso há `changeDefaultAmount`. */
  updateExpense(id: string, input: ExpenseInput): Promise<void>
  changeDefaultAmount(id: string, cents: number | null, from: Month): Promise<void>
  endExpense(id: string, lastMonth: Month): Promise<void>
  deleteExpense(id: string): Promise<void>
  listIncomes(): Promise<Income[]>
  createIncome(input: IncomeInput): Promise<void>
  /** Não altera o valor padrão: para isso há `changeDefaultIncome`. */
  updateIncome(id: string, input: IncomeInput): Promise<void>
  changeDefaultIncome(id: string, cents: number | null, from: Month): Promise<void>
  endIncome(id: string, lastMonth: Month): Promise<void>
  deleteIncome(id: string): Promise<void>
  /** Abre os meses que faltam e devolve despesas e rendas do intervalo, de até 24 meses. */
  listPeriod(from: Month, to: Month): Promise<{ entries: Entry[]; incomeEntries: IncomeEntry[] }>
  /** Lançamentos pagos, parciais ou sem cobrança de todas as épocas. */
  listSettled(): Promise<Entry[]>
  /** Só grava se ninguém mudou o lançamento desde a versão vista; senão, lança `ConflictError`. */
  updateEntry(seen: Entry, change: EntryChange): Promise<Entry>
  updateIncomeEntry(seen: IncomeEntry, change: IncomeEntryChange): Promise<IncomeEntry>
}
