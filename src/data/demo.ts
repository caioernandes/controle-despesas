import type { Expense } from '../domain/expense'
import type { Income } from '../domain/income'
import { addMonths, dueDate, type Month } from '../domain/month'
import { payDate } from '../domain/parts'
import { isActiveIn } from '../domain/schedule'
import { statusOf } from '../domain/status'
import { ConflictError, type Api, type Entry, type IncomeEntry } from './types'

// Dados fictícios em memória, para testar as telas sem banco. Só existe no modo `demo`.
export const DEMO_ME = 'bruno'
let members = [{ id: DEMO_ME, name: 'Bruno' }, { id: 'ana', name: 'Ana' }]
let invite: string | null = null
let expenses: Expense[] = []
let incomes: Income[] = []
let entries: Entry[] = []
let incomeEntries: IncomeEntry[] = []

const newStamp = { settledBy: null, settledAt: null, version: 1 }
const received = (x: IncomeEntry) => x.receivedOn !== null

function replaceExpense(next: Expense) {
  if (entries.some((x) => x.expenseId === next.id && x.paidCents > 0 && !isActiveIn(next, x.month))) throw new Error('Há pagamentos fora do novo período desta despesa.')
  expenses = expenses.map((e) => (e.id === next.id ? next : e))
  entries = entries.filter((x) => x.expenseId !== next.id || isActiveIn(next, x.month))
    .map((x) => (x.expenseId === next.id && statusOf(x) !== 'paid' ? { ...x, dueDate: dueDate(x.month, next.dueDay) } : x))
}
function replaceIncome(next: Income) {
  if (incomeEntries.some((x) => x.incomeId === next.id && received(x) && !isActiveIn(next, x.month))) throw new Error('Há recebimentos fora do novo período desta renda.')
  const before = findIncome(next.id)
  incomes = incomes.map((e) => (e.id === next.id ? next : e))
  incomeEntries = incomeEntries.filter((x) => x.incomeId !== next.id || isActiveIn(next, x.month))
    .map((x) => (x.incomeId === next.id && !received(x) && before.payDay !== next.payDay ? { ...x, payDay: next.payDay, expectedOn: payDate(x.month, next.payDay) } : x))
}
function find<T extends { id: string }>(list: T[], id: string, missing: string): T {
  const found = list.find((e) => e.id === id)
  if (!found) throw new Error(missing)
  return found
}
const findExpense = (id: string) => find(expenses, id, 'Despesa não encontrada.')
const findIncome = (id: string) => find(incomes, id, 'Renda não encontrada.')

function open(from: Month, to: Month) {
  for (let month = from; month <= to; month = addMonths(month, 1)) {
    for (const e of expenses) {
      if (!isActiveIn(e, month) || entries.some((x) => x.expenseId === e.id && x.month === month)) continue
      entries = [...entries, {
        ...newStamp, id: crypto.randomUUID(), expenseId: e.id, month, dueDate: dueDate(month, e.dueDay),
        amountCents: e.defaultAmountCents, amountEdited: false, paidCents: 0, paidOn: null, note: null, payPart: null,
      }]
    }
    for (const i of incomes) {
      if (!isActiveIn(i, month) || incomeEntries.some((x) => x.incomeId === i.id && x.month === month)) continue
      incomeEntries = [...incomeEntries, {
        ...newStamp, id: crypto.randomUUID(), incomeId: i.id, month, payDay: i.payDay, expectedOn: payDate(month, i.payDay),
        amountCents: i.defaultAmountCents, amountEdited: false, receivedOn: null, note: null,
      }]
    }
  }
}

function changed<T extends { version: number; settledBy: string | null; settledAt: string | null }>(current: T, seen: T, next: Partial<T>, settled: boolean, moved: boolean, by: string): T {
  if (current.version !== seen.version) throw new ConflictError(current)
  const stamp = moved ? { settledBy: settled ? by : null, settledAt: settled ? new Date().toISOString() : null } : {}
  return { ...current, ...next, ...stamp, version: current.version + 1 }
}

/** Grava como uma das pessoas; os testes usam isso para simular a outra pessoa mexendo ao mesmo tempo. */
export const demoApiAs = (by: string): Api => {
  const self: Api = {
    async people() { return { me: by, email: `${by}@example.test`, members } },
    async saveMyName(name) { members = members.map((m) => (m.id === by ? { ...m, name } : m)) },
    async inviteUntil() { return invite },
    async createInvite() { invite = new Date(Date.now() + 7 * 86_400_000).toISOString(); return '1A2B-3C4D-5E6F' },
    async cancelInvite() { invite = null },
    async listExpenses() { return [...expenses].sort((a, b) => a.name.localeCompare(b.name)) },
    async createExpense(input) { expenses = [...expenses, { ...input, id: crypto.randomUUID() }] },
    async updateExpense(id, input) { replaceExpense({ ...input, id, defaultAmountCents: findExpense(id).defaultAmountCents }) },
    async changeDefaultAmount(id, cents, from) {
      const expense = findExpense(id)
      if (from > expense.firstMonth) open(expense.firstMonth, addMonths(from, -1))
      expenses = expenses.map((e) => (e.id === id ? { ...e, defaultAmountCents: cents } : e))
      entries = entries.map((x) => (x.expenseId === id && x.month >= from && !x.paidCents && !x.amountEdited ? { ...x, amountCents: cents, version: x.version + 1 } : x))
    },
    async endExpense(id, lastMonth) { replaceExpense({ ...findExpense(id), lastMonth }) },
    async deleteExpense(id) {
      if (entries.some((x) => x.expenseId === id && x.paidCents > 0)) throw new Error('Esta despesa tem pagamentos. Encerre em vez de excluir.')
      expenses = expenses.filter((e) => e.id !== id)
      entries = entries.filter((x) => x.expenseId !== id)
    },
    async listIncomes() { return [...incomes].sort((a, b) => a.name.localeCompare(b.name)) },
    async createIncome(input) { incomes = [...incomes, { ...input, id: crypto.randomUUID() }] },
    async updateIncome(id, input) { replaceIncome({ ...input, id, defaultAmountCents: findIncome(id).defaultAmountCents }) },
    async changeDefaultIncome(id, cents, from) {
      const income = findIncome(id)
      if (from > income.firstMonth) open(income.firstMonth, addMonths(from, -1))
      incomes = incomes.map((e) => (e.id === id ? { ...e, defaultAmountCents: cents } : e))
      incomeEntries = incomeEntries.map((x) => (x.incomeId === id && x.month >= from && !received(x) && !x.amountEdited ? { ...x, amountCents: cents, version: x.version + 1 } : x))
    },
    async endIncome(id, lastMonth) { replaceIncome({ ...findIncome(id), lastMonth }) },
    async deleteIncome(id) {
      if (incomeEntries.some((x) => x.incomeId === id && received(x))) throw new Error('Esta renda já foi recebida. Encerre em vez de excluir.')
      incomes = incomes.filter((e) => e.id !== id)
      incomeEntries = incomeEntries.filter((x) => x.incomeId !== id)
    },
    async listPeriod(from, to) {
      open(from, to)
      const inside = (x: { month: Month }) => x.month >= from && x.month <= to
      return { entries: entries.filter(inside), incomeEntries: incomeEntries.filter(inside) }
    },
    async listSettled() { return entries.filter((x) => x.paidCents > 0 || x.amountCents === 0) },
    async updateEntry(seen, change) {
      const current = find(entries, seen.id, 'Este lançamento não existe mais.')
      const next = changed(current, seen, change, change.paidCents > 0, change.paidCents !== current.paidCents || change.paidOn !== current.paidOn, by)
      entries = entries.map((x) => (x.id === next.id ? next : x))
      return next
    },
    async updateIncomeEntry(seen, change) {
      const current = find(incomeEntries, seen.id, 'Este lançamento não existe mais.')
      const next = changed(current, seen, change, change.receivedOn !== null, change.receivedOn !== current.receivedOn, by)
      incomeEntries = incomeEntries.map((x) => (x.id === next.id ? next : x))
      return next
    },
  }
  return self
}

export const demoApi = demoApiAs(DEMO_ME)

const param = (name: string) => new URLSearchParams(window.location.search).get(name)
/** `?hoje=2027-03-18` finge a data, só na demonstração. */
export const demoToday = () => param('hoje')

/** `?exemplo` preenche a demonstração com uma família fictícia. */
async function seed() {
  const ana = demoApiAs('ana')
  const expense = (name: string, kind: Expense['kind'], dueDay: number, cents: number | null, more: Partial<Expense> = {}) => demoApi.createExpense({
    name, kind, dueDay, defaultAmountCents: cents, beneficiary: null, firstMonth: dueDay >= 28 ? '2026-12-01' : '2027-01-01', lastMonth: null,
    installmentsTotal: null, firstInstallment: null, ownerId: null, payPart: null, ...more,
  })
  const income = (name: string, ownerId: string | null, payDay: number | null, cents: number | null, firstMonth: Month, lastMonth: Month | null = null) =>
    demoApi.createIncome({ name, ownerId, payDay, defaultAmountCents: cents, firstMonth, lastMonth })
  await expense('Cartão Azul', 'card', 10, null, { ownerId: DEMO_ME })
  await expense('Cartão Preto', 'card', 20, null, { ownerId: 'ana' })
  await expense('Energia', 'household', 20, null)
  await expense('Internet', 'household', 30, 16000)
  await expense('Água', 'household', 22, null)
  await expense('Escola', 'school', 5, 85000, { beneficiary: 'Aluno Exemplo', lastMonth: '2027-12-01' })
  await expense('Carro', 'loan', 25, 210000, { installmentsTotal: 48, firstInstallment: 15, lastMonth: '2029-10-01' })
  await expense('IPTU', 'tax', 15, 7000, { lastMonth: '2027-10-01' })
  await expense('IPVA', 'tax', 12, 22334, { lastMonth: '2027-09-01' })
  await income('Salário Bruno, fim do mês', DEMO_ME, null, 310000, '2026-12-01')
  await income('Salário Bruno, dia 20', DEMO_ME, 20, 310000, '2027-01-01')
  await income('Salário Ana', 'ana', 5, 485000, '2027-01-01')
  await income('Renda extra', 'ana', 12, null, '2027-01-01', '2027-04-01')
  await income('13º salário', DEMO_ME, 20, 310000, '2027-11-01', '2027-12-01')
  const { entries: opened, incomeEntries: openedIncome } = await demoApi.listPeriod('2026-12-01', '2027-12-01')
  const varying: Record<string, number[]> = {
    'Cartão Azul': [184020, 221570, 197835], 'Cartão Preto': [312000, 279050], Energia: [41230, 39875, 43610], Água: [7840, 8490, 8120],
  }
  const today = demoToday() ?? new Date().toISOString().slice(0, 10)
  for (const e of opened) {
    const { name } = findExpense(e.expenseId)
    const amountCents = varying[name]?.[Number(e.month.slice(5, 7)) - 1] ?? e.amountCents
    const late = e.month === '2027-03-01' && (name === 'IPTU' || name === 'IPVA')
    const paidCents = e.dueDate > today || amountCents === null || (late && name === 'IPTU') ? 0 : late ? 10000 : amountCents
    if (amountCents === e.amountCents && !paidCents) continue
    await (name === 'Escola' || name === 'Internet' ? ana : demoApi).updateEntry(e, { ...e, amountCents, amountEdited: amountCents !== e.amountCents, paidCents, paidOn: paidCents ? e.dueDate : null })
  }
  const extra = [65000, 0, 40000]
  for (const e of openedIncome) {
    const amountCents = findIncome(e.incomeId).name === 'Renda extra' ? extra[Number(e.month.slice(5, 7)) - 1] ?? null : e.amountCents
    const receivedOn = amountCents && e.expectedOn <= today ? e.expectedOn : null
    if (amountCents === e.amountCents && !receivedOn) continue
    await (e.payDay === 5 ? ana : demoApi).updateIncomeEntry(e, { ...e, amountCents, amountEdited: amountCents !== e.amountCents, receivedOn })
  }
}

if (import.meta.env.MODE === 'demo') {
  if (param('exemplo') !== null) await seed()
  // Os testes usam para simular a outra pessoa gravando ao mesmo tempo.
  Object.assign(window, { demoAna: demoApiAs('ana') })
}
