import { createClient } from '@supabase/supabase-js'
import type { Expense, ExpenseInput, ExpenseKind } from '../domain/expense'
import type { Api, Entry } from './types'

const demo = import.meta.env.MODE === 'demo'
const url = demo ? 'http://127.0.0.1:9' : (import.meta.env.VITE_SUPABASE_URL as string | undefined)
const key = demo ? 'demo' : (import.meta.env.VITE_SUPABASE_KEY as string | undefined)
if (!url || !key) throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_KEY.')

export const supabase = createClient(url, key)

interface ExpenseRow {
  id: string; name: string; kind: ExpenseKind; beneficiary: string | null; due_day: number
  default_amount_cents: number | null; first_month: string; last_month: string | null
  installments_total: number | null; first_installment: number | null
}
interface EntryRow {
  id: string; expense_id: string; month: string; due_date: string; amount_cents: number | null
  amount_edited: boolean; paid_cents: number; paid_on: string | null; note: string | null
}

const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id, name: r.name, kind: r.kind, beneficiary: r.beneficiary, dueDay: r.due_day,
  defaultAmountCents: r.default_amount_cents, firstMonth: r.first_month, lastMonth: r.last_month,
  installmentsTotal: r.installments_total, firstInstallment: r.first_installment,
  ownerId: null, payPart: null,
})
const toEntry = (r: EntryRow): Entry => ({
  id: r.id, expenseId: r.expense_id, month: r.month, dueDate: r.due_date, amountCents: r.amount_cents,
  amountEdited: r.amount_edited, paidCents: r.paid_cents, paidOn: r.paid_on, note: r.note,
})
const fromInput = (i: ExpenseInput) => ({
  name: i.name, kind: i.kind, beneficiary: i.beneficiary, due_day: i.dueDay, first_month: i.firstMonth,
  last_month: i.lastMonth, installments_total: i.installmentsTotal, first_installment: i.firstInstallment,
})

const PAGE = 1000
/** O Supabase devolve no máximo 1.000 linhas por vez; busca todas as páginas. */
async function allPages(page: (from: number, to: number) => PromiseLike<{ data: EntryRow[] | null; error: unknown }>): Promise<Entry[]> {
  const rows: EntryRow[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows.map(toEntry)
  }
}

export const supabaseApi: Api = {
  async listExpenses() {
    const { data, error } = await supabase.from('expenses').select('*').order('name').returns<ExpenseRow[]>()
    if (error) throw error
    return data.map(toExpense)
  },
  async createExpense(input) {
    const { error } = await supabase.from('expenses').insert({ ...fromInput(input), default_amount_cents: input.defaultAmountCents })
    if (error) throw error
  },
  async updateExpense(id, input) {
    const { error } = await supabase.from('expenses').update(fromInput(input)).eq('id', id).select('id').single()
    if (error) throw error
  },
  async changeDefaultAmount(id, cents, from) {
    const { error } = await supabase.rpc('change_default_amount', { p_expense: id, p_amount_cents: cents, p_from_month: from })
    if (error) throw error
  },
  async endExpense(id, lastMonth) {
    const { error } = await supabase.from('expenses').update({ last_month: lastMonth }).eq('id', id).select('id').single()
    if (error) throw error
  },
  async deleteExpense(id) {
    const { error } = await supabase.from('expenses').delete().eq('id', id).select('id').single()
    if (error) throw error
  },
  async listEntries(from, to) {
    const opened = await supabase.rpc('open_months', { p_from: from, p_to: to })
    if (opened.error) throw opened.error
    return allPages((a, b) =>
      supabase.from('entries').select('*').gte('month', from).lte('month', to).order('due_date').order('id').range(a, b).returns<EntryRow[]>())
  },
  async listSettled() {
    return allPages((a, b) =>
      supabase.from('entries').select('*').or('paid_cents.gt.0,amount_cents.eq.0').order('id').range(a, b).returns<EntryRow[]>())
  },
  async updateEntry(id, change) {
    const { data, error } = await supabase.from('entries').update({
      amount_cents: change.amountCents, amount_edited: change.amountEdited,
      paid_cents: change.paidCents, paid_on: change.paidOn, note: change.note,
    }).eq('id', id).select('*').returns<EntryRow[]>().single()
    if (error) throw error
    return toEntry(data as unknown as EntryRow)
  },
}
