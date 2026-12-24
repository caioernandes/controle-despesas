import type { Expense } from '../domain/expense'
import { addMonths, dueDate } from '../domain/month'
import { isActiveIn } from '../domain/schedule'
import type { Api, Entry } from './types'

// Dados fictícios em memória, para testar as telas sem banco. Só existe no modo `demo`.
let expenses: Expense[] = []
let entries: Entry[] = []

const paidOutside = (e: Expense) => entries.some((x) => x.expenseId === e.id && x.paidCents > 0 && !isActiveIn(e, x.month))
function replace(next: Expense) {
  if (paidOutside(next)) throw new Error('Há pagamentos fora do novo período desta despesa.')
  expenses = expenses.map((e) => (e.id === next.id ? next : e))
  entries = entries.filter((x) => x.expenseId !== next.id || isActiveIn(next, x.month))
}
const find = (id: string) => {
  const found = expenses.find((e) => e.id === id)
  if (!found) throw new Error('Despesa não encontrada.')
  return found
}

export const demoApi: Api = {
  async listExpenses() { return [...expenses].sort((a, b) => a.name.localeCompare(b.name)) },
  async createExpense(input) { expenses.push({ ...input, id: crypto.randomUUID() }) },
  async updateExpense(id, input) { replace({ ...input, id, defaultAmountCents: find(id).defaultAmountCents }) },
  async changeDefaultAmount(id, cents, from) {
    const expense = find(id)
    if (from > expense.firstMonth) await demoApi.listEntries(expense.firstMonth, addMonths(from, -1))
    replace({ ...expense, defaultAmountCents: cents })
    entries = entries.map((x) => x.expenseId === id && x.month >= from && !x.paidCents && !x.amountEdited ? { ...x, amountCents: cents } : x)
  },
  async endExpense(id, lastMonth) { replace({ ...find(id), lastMonth }) },
  async deleteExpense(id) {
    if (entries.some((x) => x.expenseId === id && x.paidCents > 0)) throw new Error('Esta despesa tem pagamentos. Encerre em vez de excluir.')
    expenses = expenses.filter((e) => e.id !== id)
    entries = entries.filter((x) => x.expenseId !== id)
  },
  async listEntries(from, to) {
    for (let month = from; month <= to; month = addMonths(month, 1)) {
      for (const e of expenses) {
        if (!isActiveIn(e, month) || entries.some((x) => x.expenseId === e.id && x.month === month)) continue
        entries.push({
          id: crypto.randomUUID(), expenseId: e.id, month, dueDate: dueDate(month, e.dueDay),
          amountCents: e.defaultAmountCents, amountEdited: false, paidCents: 0, paidOn: null, note: null,
        })
      }
    }
    return entries.filter((x) => x.month >= from && x.month <= to)
  },
  async listSettled() { return entries.filter((x) => x.paidCents > 0 || x.amountCents === 0) },
  async updateEntry(id, change) {
    entries = entries.map((x) => (x.id === id ? { ...x, ...change } : x))
    return entries.find((x) => x.id === id)!
  },
}
