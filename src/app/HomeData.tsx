import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '../data/api'
import { errorMessage } from '../data/errors'
import { ConflictError, type Entry, type EntryChange, type IncomeEntry, type IncomeEntryChange, type Member, type People } from '../data/types'
import type { Bill, Earning } from '../domain/balance'
import type { Expense } from '../domain/expense'
import type { Income } from '../domain/income'
import { makeMonth, type IsoDate, type Month } from '../domain/month'
import { currentSlot, incomePartOf, partOf, type Slot } from '../domain/parts'
import { statusOf } from '../domain/status'
import { formatCents } from '../domain/money'
import { todayIso } from './today'

/** O controle começa em janeiro de 2027 (spec 001, D1). */
export const START: Month = '2027-01-01'

export interface BillRow extends Entry, Bill { expense: Expense }
export interface EarningRow extends IncomeEntry, Earning { income: Income }

interface Raw extends People { expenses: Expense[]; incomes: Income[]; entries: Entry[]; incomeEntries: IncomeEntry[]; settled: Entry[] }

export interface HomeData extends People {
  expenses: Expense[]
  incomes: Income[]
  /** Contas e rendas do ano mostrado e do anterior, já com o mês e a parte em que contam. */
  bills: BillRow[]
  earnings: EarningRow[]
  settled: Entry[]
  /** Nome de quem é a despesa ou renda; null = família. */
  nameOf: (id: string | null) => string
}

export interface Toast { text: string; error?: boolean; undo?: () => void }

interface HomeState {
  data: HomeData | null
  error: string | null
  reload: () => void
  today: IsoDate
  /** Parte do salário em uso hoje. */
  current: Slot
  month: Month
  setMonth: (month: Month) => void
  toast: Toast | null
  setToast: (toast: Toast | null) => void
  busy: boolean
  /** Lança `ConflictError` se a outra pessoa mudou antes; os dados da tela são atualizados. */
  saveBill: (seen: Entry, change: EntryChange) => Promise<Entry>
  saveEarning: (seen: IncomeEntry, change: IncomeEntryChange) => Promise<IncomeEntry>
  pay: (bill: BillRow) => void
  receive: (earning: EarningRow) => void
}

const Context = createContext<HomeState | null>(null)

export function useHome(): HomeState {
  const state = use(Context)
  if (!state) throw new Error('useHome fora de HomeProvider')
  return state
}
/** Dentro das telas que só aparecem depois de carregar. */
export function useHomeData(): HomeState & { data: HomeData } {
  const state = useHome()
  if (!state.data) throw new Error('Dados ainda não carregados')
  return { ...state, data: state.data }
}

async function loadYear(year: number): Promise<Raw> {
  const [people, expenses, incomes, period, settled] = await Promise.all([
    api.people(), api.listExpenses(), api.listIncomes(), api.listPeriod(makeMonth(year - 1, 1), makeMonth(year, 12)), api.listSettled(),
  ])
  return { ...people, expenses, incomes, ...period, settled }
}

const swap = <T extends { id: string }>(list: T[], next: T) => list.map((x) => (x.id === next.id ? next : x))

function patched(raw: Raw, next: Entry): Raw {
  const settled = raw.settled.filter((x) => x.id !== next.id)
  if (next.paidCents > 0 || statusOf(next) === 'no-charge') settled.push(next)
  return { ...raw, entries: swap(raw.entries, next), settled }
}

function describeConflict(error: ConflictError<Entry | IncomeEntry>, members: Member[]): string {
  const { current } = error
  const who = members.find((m) => m.id === current.settledBy)?.name
  const amount = current.amountCents === null ? 'sem valor' : formatCents(current.amountCents)
  const done = 'paidCents' in current
    ? current.paidCents > 0 ? `, pago ${formatCents(current.paidCents)}${who ? ` por ${who}` : ''}` : ', nada pago'
    : current.receivedOn ? `, recebido${who ? ` por ${who}` : ''}` : ', ainda não recebido'
  return `${error.message} Agora está assim: ${amount}${done}.`
}

export function HomeProvider({ children }: { children: ReactNode }) {
  const [today, setToday] = useState(todayIso)
  const current = useMemo(() => currentSlot(today), [today])
  const [month, moveTo] = useState<Month>(() => (current.month > START ? current.month : START))
  const year = Number(month.slice(0, 4))
  const [loaded, setLoaded] = useState<{ year: number; raw: Raw } | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [busy, setBusy] = useState(false)
  /** Descarta respostas que ficaram velhas: troca de ano ou gravação feita no meio do caminho. */
  const turn = useRef(0)

  const reload = useCallback(() => {
    const mine = ++turn.current
    loadYear(year).then(
      (raw) => { if (mine === turn.current) { setLoaded({ year, raw }); setFailure(null) } },
      (error: unknown) => { if (mine === turn.current) setFailure(errorMessage(error)) },
    )
  }, [year])
  useEffect(reload, [reload])

  // Ao voltar para o app ou recuperar a internet, busca o que a outra pessoa mudou.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      setToday(todayIso())
      reload()
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [reload])

  useEffect(() => {
    if (!toast || toast.error) return
    const timer = setTimeout(() => setToast(null), 12_000)
    return () => clearTimeout(timer)
  }, [toast])

  const raw = loaded?.year === year ? loaded.raw : null
  const data = useMemo<HomeData | null>(() => {
    if (!raw) return null
    const expenses = new Map(raw.expenses.map((e) => [e.id, e]))
    const incomes = new Map(raw.incomes.map((i) => [i.id, i]))
    return {
      ...raw,
      bills: raw.entries.flatMap((entry) => {
        const expense = expenses.get(entry.expenseId)
        const slot = expense && partOf(entry.month, Number(entry.dueDate.slice(8)), entry.payPart ?? expense.payPart)
        return expense && slot ? [{ ...entry, expense, slot }] : []
      }),
      earnings: raw.incomeEntries.flatMap((entry) => {
        const income = incomes.get(entry.incomeId)
        return income ? [{ ...entry, income, ownerId: income.ownerId, slot: incomePartOf(entry.month, entry.payDay) }] : []
      }),
      nameOf: (id) => (id === null ? 'Família' : raw.members.find((m) => m.id === id)?.name ?? 'Família'),
    }
  }, [raw])

  async function guarded<T extends Entry | IncomeEntry>(save: () => Promise<T>, patch: (raw: Raw, next: T) => Raw): Promise<T> {
    setBusy(true)
    try {
      const next = await save()
      turn.current += 1
      setLoaded((l) => l && { ...l, raw: patch(l.raw, next) })
      return next
    } catch (error) {
      if (error instanceof ConflictError) {
        reload()
        error.message = describeConflict(error, loaded?.raw.members ?? [])
      }
      throw error
    } finally {
      setBusy(false)
    }
  }
  const saveBill = (seen: Entry, change: EntryChange) => guarded(() => api.updateEntry(seen, change), patched)
  const saveEarning = (seen: IncomeEntry, change: IncomeEntryChange) =>
    guarded(() => api.updateIncomeEntry(seen, change), (r, next) => ({ ...r, incomeEntries: swap(r.incomeEntries, next) }))

  /** Um toque: grava, avisa e oferece desfazer. */
  function oneTap(name: string, done: string, save: () => Promise<() => Promise<unknown>>) {
    const failed = (error: unknown) => setToast({ text: `${name}: ${errorMessage(error)}`, error: true })
    setToast(null)
    save().then((revert) => setToast({
      text: `${name}: ${done}`,
      undo: () => { setToast(null); revert().catch(failed) },
    }), failed)
  }
  const pay = (bill: BillRow) => oneTap(bill.expense.name, 'pago', async () => {
    const paid = await saveBill(bill, { ...bill, paidCents: bill.amountCents ?? 0, paidOn: today })
    return () => saveBill(paid, bill)
  })
  const receive = (earning: EarningRow) => oneTap(earning.income.name, 'recebido', async () => {
    const got = await saveEarning(earning, { ...earning, receivedOn: today })
    return () => saveEarning(got, earning)
  })

  const setMonth = (next: Month) => { setToast(null); moveTo(next) }
  return (
    <Context value={{ data, error: failure, reload, today, current, month, setMonth, toast, setToast, busy, saveBill, saveEarning, pay, receive }}>
      {children}
    </Context>
  )
}
