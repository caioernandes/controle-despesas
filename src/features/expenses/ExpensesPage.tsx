import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { api } from '../../data/api'
import type { Entry } from '../../data/types'
import { EXPENSE_KINDS, periodProgress, type Expense } from '../../domain/expense'
import { formatCents } from '../../domain/money'
import { monthOf, toIsoDate } from '../../domain/month'
import { KIND_LABEL, monthLabel } from '../../ui/labels'
import { Button, LoadState } from '../../ui/ui'
import { useLoad } from '../../ui/useLoad'
import { ExpenseDialog } from './ExpenseDialog'

/** Quantas mensalidades ou parcelas foram pagas e quantas faltam. */
function Progress({ expense, settled }: { expense: Expense; settled: Entry[] }) {
  if (expense.kind !== 'school' && expense.kind !== 'loan') return null
  const progress = periodProgress(expense, settled.filter((e) => e.expenseId === expense.id))
  if (!progress) return null
  const loan = expense.kind === 'loan'
  const unit = loan ? 'parcela' : 'mensalidade'
  return (
    <span className="mt-1 block text-sm">
      {progress.paid === 1 ? `1 ${unit} paga` : `${progress.paid} ${unit}s pagas`} no app · {progress.left === 1 ? 'falta 1' : `faltam ${progress.left}`}
      {loan && progress.leftCents !== null && (
        <span className="block text-muted">Soma do que falta, pelo valor atual: {formatCents(progress.leftCents)}. Não é o saldo para quitar no banco.</span>
      )}
    </span>
  )
}

export function ExpensesPage() {
  const load = useCallback(async () => {
    const [expenses, settled] = await Promise.all([api.listExpenses(), api.listSettled()])
    return { expenses, settled }
  }, [])
  const { data, error, reload } = useLoad(load)
  const [open, setOpen] = useState<Expense | 'new' | null>(null)
  const now = monthOf(toIsoDate(new Date()))
  const close = () => { setOpen(null); reload() }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Despesas</h1>
        <Button onClick={() => setOpen('new')}><Plus size={18} />Nova despesa</Button>
      </div>
      {!data ? <LoadState error={error} onRetry={reload} /> : data.expenses.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center">Cadastre aqui o que você paga todo mês: cartões, contas, mensalidades e financiamentos.</p>
      ) : EXPENSE_KINDS.filter((k) => data.expenses.some((e) => e.kind === k)).map((kind) => (
        <section key={kind}>
          <h2 className="mb-2 text-sm font-medium text-muted">{KIND_LABEL[kind]}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {data.expenses.filter((e) => e.kind === kind).map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => setOpen(e)} className="w-full p-3 text-left">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium">{e.name}</span>
                    <span className="shrink-0 tabular-nums">{e.defaultAmountCents === null ? 'Valor varia' : formatCents(e.defaultAmountCents)}</span>
                  </span>
                  <span className="block text-sm text-muted">
                    {[e.beneficiary, `Vence dia ${e.dueDay}`, e.lastMonth && `${e.lastMonth < now ? 'Encerrada em' : 'Até'} ${monthLabel(e.lastMonth).toLowerCase()}`].filter(Boolean).join(' · ')}
                  </span>
                  <Progress expense={e} settled={data.settled} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {open && <ExpenseDialog expense={open === 'new' ? null : open} onClose={close} onSaved={close} />}
    </div>
  )
}
