import { createClient } from '@supabase/supabase-js'
import type { Expense, ExpenseInput, ExpenseKind } from '../domain/expense'
import type { Income, IncomeInput } from '../domain/income'
import type { PayPart } from '../domain/parts'
import { ConflictError, type Api, type Entry, type IncomeEntry } from './types'

const demo = import.meta.env.MODE === 'demo'
const url = demo ? 'http://127.0.0.1:9' : (import.meta.env.VITE_SUPABASE_URL as string | undefined)
const key = demo ? 'demo' : (import.meta.env.VITE_SUPABASE_KEY as string | undefined)
if (!url || !key) throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_KEY.')

export const supabase = createClient(url, key)

interface ExpenseRow {
  id: string; name: string; kind: ExpenseKind; beneficiary: string | null; due_day: number
  default_amount_cents: number | null; first_month: string; last_month: string | null
  installments_total: number | null; first_installment: number | null; owner_id: string | null; pay_part: PayPart | null
}
interface Stamp { settled_by: string | null; settled_at: string | null; version: number }
interface EntryRow extends Stamp {
  id: string; expense_id: string; month: string; due_date: string; amount_cents: number | null
  amount_edited: boolean; paid_cents: number; paid_on: string | null; note: string | null; pay_part: PayPart | null
}
interface IncomeRow {
  id: string; name: string; owner_id: string | null; pay_day: number | null; default_amount_cents: number | null
  first_month: string; last_month: string | null
}
interface IncomeEntryRow extends Stamp {
  id: string; income_id: string; month: string; pay_day: number | null; expected_on: string; amount_cents: number | null
  amount_edited: boolean; received_on: string | null; note: string | null
}

const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id, name: r.name, kind: r.kind, beneficiary: r.beneficiary, dueDay: r.due_day,
  defaultAmountCents: r.default_amount_cents, firstMonth: r.first_month, lastMonth: r.last_month,
  installmentsTotal: r.installments_total, firstInstallment: r.first_installment,
  ownerId: r.owner_id, payPart: r.pay_part,
})
const toEntry = (r: EntryRow): Entry => ({
  id: r.id, expenseId: r.expense_id, month: r.month, dueDate: r.due_date, amountCents: r.amount_cents,
  amountEdited: r.amount_edited, paidCents: r.paid_cents, paidOn: r.paid_on, note: r.note,
  payPart: r.pay_part, settledBy: r.settled_by, settledAt: r.settled_at, version: r.version,
})
const toIncome = (r: IncomeRow): Income => ({
  id: r.id, name: r.name, ownerId: r.owner_id, payDay: r.pay_day, defaultAmountCents: r.default_amount_cents,
  firstMonth: r.first_month, lastMonth: r.last_month,
})
const toIncomeEntry = (r: IncomeEntryRow): IncomeEntry => ({
  id: r.id, incomeId: r.income_id, month: r.month, payDay: r.pay_day, expectedOn: r.expected_on, amountCents: r.amount_cents,
  amountEdited: r.amount_edited, receivedOn: r.received_on, note: r.note,
  settledBy: r.settled_by, settledAt: r.settled_at, version: r.version,
})
const fromInput = (i: ExpenseInput) => ({
  name: i.name, kind: i.kind, beneficiary: i.beneficiary, due_day: i.dueDay, first_month: i.firstMonth,
  last_month: i.lastMonth, installments_total: i.installmentsTotal, first_installment: i.firstInstallment,
  owner_id: i.ownerId, pay_part: i.payPart,
})
const fromIncome = (i: IncomeInput) => ({
  name: i.name, owner_id: i.ownerId, pay_day: i.payDay, first_month: i.firstMonth, last_month: i.lastMonth,
})

function check({ error }: { error: unknown }) {
  if (error) throw error
}

const PAGE = 1000
/** O Supabase devolve no máximo 1.000 linhas por vez; busca todas as páginas. */
async function allPages<Row>(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows
  }
}

/** Grava só se a versão ainda é a que a pessoa estava vendo. */
async function updateSeen<Row>(table: 'entries' | 'income_entries', seen: { id: string; version: number }, values: object): Promise<Row> {
  const { data, error } = await supabase.from(table).update(values).eq('id', seen.id).eq('version', seen.version).select('*').returns<Row[]>()
  if (error) throw error
  if (data?.[0]) return data[0]
  const now = await supabase.from(table).select('*').eq('id', seen.id).returns<Row[]>()
  if (now.error) throw now.error
  if (!now.data?.[0]) throw new Error('Este lançamento não existe mais.')
  throw new ConflictError(now.data[0])
}
async function translated<Row, T>(update: Promise<Row>, map: (row: Row) => T): Promise<T> {
  try {
    return map(await update)
  } catch (error) {
    throw error instanceof ConflictError ? new ConflictError(map(error.current as Row)) : error
  }
}

export const supabaseApi: Api = {
  async people() {
    const [user, members] = await Promise.all([
      supabase.auth.getSession(),
      supabase.from('home_members').select('user_id, name').order('created_at').returns<{ user_id: string; name: string }[]>(),
    ])
    if (user.error) throw user.error
    if (members.error) throw members.error
    const me = user.data.session?.user
    return { me: me?.id ?? '', email: me?.email ?? '', members: members.data.map((m) => ({ id: m.user_id, name: m.name })) }
  },
  async saveMyName(name) {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error
    check(await supabase.from('home_members').update({ name }).eq('user_id', data.session?.user.id ?? '').select('user_id').single())
  },
  async inviteUntil() {
    const { data, error } = await supabase.from('invites').select('expires_at').gt('expires_at', new Date().toISOString()).returns<{ expires_at: string }[]>()
    if (error) throw error
    return data[0]?.expires_at ?? null
  },
  async createInvite() {
    const { data, error } = await supabase.rpc('create_invite')
    if (error) throw error
    return data as string
  },
  async cancelInvite() {
    check(await supabase.from('invites').delete().not('home_id', 'is', null))
  },
  async listExpenses() {
    const { data, error } = await supabase.from('expenses').select('*').order('name').returns<ExpenseRow[]>()
    if (error) throw error
    return data.map(toExpense)
  },
  async createExpense(input) {
    check(await supabase.from('expenses').insert({ ...fromInput(input), default_amount_cents: input.defaultAmountCents }))
  },
  async updateExpense(id, input) {
    check(await supabase.from('expenses').update(fromInput(input)).eq('id', id).select('id').single())
  },
  async changeDefaultAmount(id, cents, from) {
    check(await supabase.rpc('change_default_amount', { p_expense: id, p_amount_cents: cents, p_from_month: from }))
  },
  async endExpense(id, lastMonth) {
    check(await supabase.from('expenses').update({ last_month: lastMonth }).eq('id', id).select('id').single())
  },
  async deleteExpense(id) {
    check(await supabase.from('expenses').delete().eq('id', id).select('id').single())
  },
  async listIncomes() {
    const { data, error } = await supabase.from('incomes').select('*').order('name').returns<IncomeRow[]>()
    if (error) throw error
    return data.map(toIncome)
  },
  async createIncome(input) {
    check(await supabase.from('incomes').insert({ ...fromIncome(input), default_amount_cents: input.defaultAmountCents }))
  },
  async updateIncome(id, input) {
    check(await supabase.from('incomes').update(fromIncome(input)).eq('id', id).select('id').single())
  },
  async changeDefaultIncome(id, cents, from) {
    check(await supabase.rpc('change_default_income', { p_income: id, p_amount_cents: cents, p_from_month: from }))
  },
  async endIncome(id, lastMonth) {
    check(await supabase.from('incomes').update({ last_month: lastMonth }).eq('id', id).select('id').single())
  },
  async deleteIncome(id) {
    check(await supabase.from('incomes').delete().eq('id', id).select('id').single())
  },
  async listPeriod(from, to) {
    check(await supabase.rpc('open_months', { p_from: from, p_to: to }))
    const [entries, incomeEntries] = await Promise.all([
      allPages((a, b) => supabase.from('entries').select('*').gte('month', from).lte('month', to).order('due_date').order('id').range(a, b).returns<EntryRow[]>()),
      allPages((a, b) => supabase.from('income_entries').select('*').gte('month', from).lte('month', to).order('expected_on').order('id').range(a, b).returns<IncomeEntryRow[]>()),
    ])
    return { entries: entries.map(toEntry), incomeEntries: incomeEntries.map(toIncomeEntry) }
  },
  async listSettled() {
    const rows = await allPages((a, b) =>
      supabase.from('entries').select('*').or('paid_cents.gt.0,amount_cents.eq.0').order('id').range(a, b).returns<EntryRow[]>())
    return rows.map(toEntry)
  },
  updateEntry(seen, change) {
    return translated(updateSeen<EntryRow>('entries', seen, {
      amount_cents: change.amountCents, amount_edited: change.amountEdited,
      paid_cents: change.paidCents, paid_on: change.paidOn, note: change.note, pay_part: change.payPart,
    }), toEntry)
  },
  updateIncomeEntry(seen, change) {
    return translated(updateSeen<IncomeEntryRow>('income_entries', seen, {
      amount_cents: change.amountCents, amount_edited: change.amountEdited,
      received_on: change.receivedOn, expected_on: change.expectedOn, note: change.note,
    }), toIncomeEntry)
  },
}
