import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useState } from 'react'
import { api } from '../../data/api'
import { errorMessage } from '../../data/errors'
import type { Entry, EntryChange } from '../../data/types'
import { EXPENSE_KINDS, type Expense, type ExpenseKind } from '../../domain/expense'
import { formatCents } from '../../domain/money'
import { addMonths, monthOf, toIsoDate, type Month } from '../../domain/month'
import { installmentIn } from '../../domain/schedule'
import { isOverdue, remainingCents, statusOf } from '../../domain/status'
import { sumEntries } from '../../domain/totals'
import { dateLabel, KIND_LABEL, monthLabel, STATUS_CLASS, statusText } from '../../ui/labels'
import { Button, ErrorText, LoadState } from '../../ui/ui'
import { useLoad } from '../../ui/useLoad'
import { EntryDialog } from './EntryDialog'

const DONE = new Set(['paid', 'no-charge'])
const arrow = 'grid size-11 place-items-center rounded-lg border border-line bg-surface'

function installmentText(expense: Expense, month: Month): string | null {
  if (!expense.installmentsTotal || !expense.firstInstallment) return null
  const number = installmentIn({ firstMonth: expense.firstMonth, total: expense.installmentsTotal, first: expense.firstInstallment }, month)
  return number === null ? null : `Parcela ${number} de ${expense.installmentsTotal}`
}

export function MonthPage() {
  const today = toIsoDate(new Date())
  const [month, setMonth] = useState<Month>(monthOf(today))
  const [kind, setKind] = useState<ExpenseKind | ''>('')
  const [open, setOpen] = useState<Entry | null>(null)
  const [undo, setUndo] = useState<{ entry: Entry; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const [expenses, entries] = await Promise.all([api.listExpenses(), api.listEntries(month, month)])
    return { expenses: new Map(expenses.map((e) => [e.id, e])), entries }
  }, [month])
  const { data, error: loadError, reload } = useLoad(load)

  const go = (to: Month) => { setMonth(to); setKind(''); setUndo(null); setError('') }

  async function save(entry: Entry, change: EntryChange, after: () => void) {
    setBusy(true)
    setError('')
    try {
      await api.updateEntry(entry.id, change)
      after()
      reload()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const rows = (data?.entries ?? []).flatMap((entry) => {
    const expense = data?.expenses.get(entry.expenseId)
    return expense ? [{ entry, expense }] : []
  })
  const visible = rows
    .filter((r) => !kind || r.expense.kind === kind)
    .sort((a, b) =>
      Number(DONE.has(statusOf(a.entry))) - Number(DONE.has(statusOf(b.entry)))
      || a.entry.dueDate.localeCompare(b.entry.dueDate)
      || a.expense.name.localeCompare(b.expense.name, 'pt-BR'))
  const totals = sumEntries(rows.map((r) => r.entry))
  const kinds = EXPENSE_KINDS.filter((k) => rows.some((r) => r.expense.kind === k))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Mês anterior" onClick={() => go(addMonths(month, -1))} className={arrow}><ChevronLeft /></button>
        <div className="text-center">
          <h1 className="text-xl font-semibold">{monthLabel(month)}</h1>
          {month !== monthOf(today) && <button type="button" onClick={() => go(monthOf(today))} className="min-h-8 text-sm text-accent underline">Ir para o mês atual</button>}
        </div>
        <button type="button" aria-label="Próximo mês" onClick={() => go(addMonths(month, 1))} className={arrow}><ChevronRight /></button>
      </div>

      {!data ? <LoadState error={loadError} onRetry={reload} /> : rows.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-6 text-center">
          <p className="mb-4">Nenhuma despesa neste mês.</p>
          <a href="#despesas" className="text-accent underline">Cadastrar despesas</a>
        </div>
      ) : (
        <>
          <section aria-label="Resumo do mês" className="rounded-xl border border-line bg-surface p-4">
            <p className="text-sm text-muted">Falta pagar</p>
            <p className="text-3xl font-semibold tabular-nums">{formatCents(totals.remainingCents)}</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3">
              <div><dt className="text-sm text-muted">Total do mês</dt><dd className="font-medium tabular-nums">{formatCents(totals.totalCents)}</dd></div>
              <div><dt className="text-sm text-muted">Pago</dt><dd className="font-medium text-good tabular-nums">{formatCents(totals.paidCents)}</dd></div>
            </dl>
            {totals.withoutAmount > 0 && (
              <p className="mt-3 text-sm text-warn">{totals.withoutAmount === 1 ? '1 despesa ainda está sem valor e não entra no total.' : `${totals.withoutAmount} despesas ainda estão sem valor e não entram no total.`}</p>
            )}
          </section>

          {kinds.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-0.5" role="group" aria-label="Filtrar por tipo">
              {(['', ...kinds] as const).map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-10 shrink-0 rounded-full border px-4 text-sm ${kind === k ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface'}`}>
                  {k ? KIND_LABEL[k] : 'Todas'}
                </button>
              ))}
            </div>
          )}
          <ErrorText>{error || loadError}</ErrorText>

          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {visible.map(({ entry, expense }) => {
              const status = statusOf(entry)
              const late = isOverdue(entry, today)
              const extra = [installmentText(expense, month), expense.beneficiary].filter(Boolean).join(' · ')
              return (
                <li key={entry.id} className="flex items-center gap-2 p-3">
                  <button type="button" onClick={() => setOpen(entry)} className="min-w-0 flex-1 text-left">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-medium">{expense.name}</span>
                      <span className="shrink-0 font-medium tabular-nums">{entry.amountCents === null ? '—' : formatCents(entry.amountCents)}</span>
                    </span>
                    {extra && <span className="block truncate text-sm text-muted">{extra}</span>}
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                      <span className={`rounded px-2 py-0.5 font-medium ${STATUS_CLASS[status]} ${status === 'pending' ? 'border border-line' : ''}`}>
                        {late ? <span className="text-late">{statusText(entry, today)}</span> : statusText(entry, today)}
                      </span>
                      <span>{status === 'paid' && entry.paidOn ? `em ${dateLabel(entry.paidOn)}` : `vence dia ${Number(entry.dueDate.slice(8))}`}</span>
                      {status === 'partial' && <span>faltam {formatCents(remainingCents(entry))}</span>}
                    </span>
                  </button>
                  {status === 'no-amount' && <Button variant="secondary" className="px-3 text-sm" aria-label={`Informar valor de ${expense.name}`} onClick={() => setOpen(entry)}>Valor</Button>}
                  {(status === 'pending' || status === 'partial') && (
                    <Button disabled={busy} className="px-3 text-sm" aria-label={`Pagar ${expense.name}`} onClick={() => void save(entry, { ...entry, paidCents: entry.amountCents ?? 0, paidOn: today }, () => setUndo({ entry, name: expense.name }))}><Check size={16} />Pagar</Button>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-20 z-10 mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg bg-ink py-2 pr-2 pl-4 text-bg md:bottom-6">
          <span className="min-w-0 truncate">{undo.name}: pago</span>
          <button type="button" disabled={busy} onClick={() => void save(undo.entry, undo.entry, () => setUndo(null))} className="min-h-10 px-3 font-semibold underline">Desfazer</button>
        </div>
      )}
      {open && <EntryDialog entry={open} name={data?.expenses.get(open.expenseId)?.name ?? ''} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); setUndo(null); reload() }} />}
    </div>
  )
}
