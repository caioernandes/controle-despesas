import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useState } from 'react'
import { api } from '../../data/api'
import type { Entry } from '../../data/types'
import { formatCents } from '../../domain/money'
import { makeMonth, monthsOfYear, semesterOf, toIsoDate } from '../../domain/month'
import { isOverdue, statusOf } from '../../domain/status'
import { sumEntries, yearTotals, type Totals } from '../../domain/totals'
import { monthLabel, shortMonth, STATUS_CLASS, statusText } from '../../ui/labels'
import { LoadState } from '../../ui/ui'
import { useLoad } from '../../ui/useLoad'
import { EntryDialog } from '../month/EntryDialog'

const amount = (totals: Totals | undefined) => formatCents(totals?.totalCents ?? 0)
const totalCell = 'border-b border-l border-line px-3 py-2 text-right font-semibold whitespace-nowrap tabular-nums'
const head = 'border-b border-l border-line bg-idle-bg px-3 py-2 text-right font-medium whitespace-nowrap'
const arrow = 'grid size-11 place-items-center rounded-lg border border-line bg-surface'

export function YearPage() {
  const today = toIsoDate(new Date())
  const [year, setYear] = useState(Math.max(Number(today.slice(0, 4)), 2027))
  const [open, setOpen] = useState<Entry | null>(null)
  const load = useCallback(async () => {
    const [expenses, entries] = await Promise.all([api.listExpenses(), api.listEntries(makeMonth(year, 1), makeMonth(year, 12))])
    return { expenses: expenses.filter((e) => entries.some((x) => x.expenseId === e.id)), entries }
  }, [year])
  const { data, error, reload } = useLoad(load)
  const months = monthsOfYear(year)
  const halves = [
    { number: 1, months: months.slice(0, 6) },
    { number: 2, months: months.slice(6) },
  ] as const
  const totals = data && yearTotals(data.entries)

  function monthCell(name: string, month: string, entry: Entry | undefined) {
    if (!entry) return <td key={month} className="border-b border-l border-line" />
    const text = statusText(entry, today)
    const value = entry.amountCents === null ? null : formatCents(entry.amountCents)
    return (
      <td key={month} className={`border-b border-l border-line p-0 ${STATUS_CLASS[statusOf(entry)]}`}>
        <button type="button" aria-label={`${name}, ${monthLabel(month)}: ${[value, text].filter(Boolean).join(', ')}`} onClick={() => setOpen(entry)} className="block min-h-12 w-full px-3 py-1 text-right whitespace-nowrap tabular-nums">
          {value ?? '—'}
          <span className={`block text-xs ${isOverdue(entry, today) ? 'font-medium text-late' : ''}`}>{text}</span>
        </button>
      </td>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Ano anterior" onClick={() => setYear(year - 1)} className={arrow}><ChevronLeft /></button>
        <h1 className="text-xl font-semibold">{year}</h1>
        <button type="button" aria-label="Próximo ano" onClick={() => setYear(year + 1)} className={arrow}><ChevronRight /></button>
      </div>
      {!data || !totals ? <LoadState error={error} onRetry={reload} /> : data.expenses.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center">Nenhuma despesa em {year}.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface" tabIndex={0} role="region" aria-label={`Despesas de ${year}`}>
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 border-b border-line bg-idle-bg px-3 py-2 text-left font-medium">Despesa</th>
                {halves.map((half) => [
                  ...half.months.map((m) => <th key={m} scope="col" className={head}>{shortMonth(m)}</th>),
                  <th key={half.number} scope="col" className={head}>{half.number}º semestre</th>,
                ])}
                <th scope="col" className={head}>Ano</th>
              </tr>
            </thead>
            <tbody>
              {data.expenses.map((expense) => {
                const own = data.entries.filter((e) => e.expenseId === expense.id)
                return (
                  <tr key={expense.id}>
                    <th scope="row" className="sticky left-0 z-10 max-w-32 border-b border-line bg-surface px-3 py-2 text-left font-medium wrap-break-word sm:max-w-56">{expense.name}</th>
                    {halves.map((half) => [
                      ...half.months.map((m) => monthCell(expense.name, m, own.find((e) => e.month === m))),
                      <td key={half.number} className={totalCell}>{amount(sumEntries(own.filter((e) => semesterOf(e.month) === half.number)))}</td>,
                    ])}
                    <td className={totalCell}>{amount(totals.byExpense.get(expense.id))}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="sticky left-0 z-10 bg-idle-bg px-3 py-3 text-left">Total</th>
                {halves.map((half) => [
                  ...half.months.map((m) => <td key={m} className={`${totalCell} bg-idle-bg`}>{amount(totals.byMonth.get(m))}</td>),
                  <td key={half.number} className={`${totalCell} bg-idle-bg`}>{amount(totals.semesters[half.number])}</td>,
                ])}
                <td className={`${totalCell} bg-idle-bg`}>{amount(totals.year)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {totals && totals.year.withoutAmount > 0 && (
        <p className="text-sm text-muted">Lançamentos ainda sem valor, fora dos totais: {totals.year.withoutAmount}.</p>
      )}
      {open && <EntryDialog entry={open} name={data?.expenses.find((e) => e.id === open.expenseId)?.name ?? ''} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload() }} />}
    </div>
  )
}
