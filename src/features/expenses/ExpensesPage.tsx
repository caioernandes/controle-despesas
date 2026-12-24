import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { useHomeData } from '../../app/HomeData'
import { PageTop } from '../../app/PageTop'
import { go, useRoute } from '../../app/route'
import { EXPENSE_KINDS, expenseStats, periodProgress, type Expense } from '../../domain/expense'
import { formatCents } from '../../domain/money'
import { monthOf, monthsOfYear } from '../../domain/month'
import { sumEntries } from '../../domain/totals'
import { KIND_LABEL, KINDS_LABEL, monthLabel, monthName, PAY_PART_LABEL } from '../../ui/labels'
import { KindIcon } from '../../ui/marks'
import { Button, Empty } from '../../ui/ui'
import { Progress } from '../home/HomePage'
import { ExpenseDialog } from './ExpenseDialog'

function Detail({ expense, onEdit }: { expense: Expense; onEdit: () => void }) {
  const { data, month, current } = useHomeData()
  const year = Number(month.slice(0, 4))
  const months = monthsOfYear(year)
  const own = data.bills.filter((b) => b.expenseId === expense.id && months.includes(b.slot.month)).map((b) => ({ ...b, month: b.slot.month }))
  const stats = expenseStats(own, current.month > `${year}-12-01` ? `${year}-12-01` : current.month)
  const progress = expense.kind === 'school' || expense.kind === 'loan' ? periodProgress(expense, data.settled.filter((e) => e.expenseId === expense.id)) : null
  return (
    <div className="in">
      <Button small variant="line" className="back" onClick={() => go('despesas')}><ChevronLeft size={18} aria-hidden />Voltar à lista</Button>
      <div className="flex items-center gap-3">
        <KindIcon kind={expense.kind} />
        <div className="min-w-0"><h2 className="name">{expense.name}</h2><p className="sm muted">{[KIND_LABEL[expense.kind], expense.beneficiary, data.nameOf(expense.ownerId)].filter(Boolean).join(', ')}</p></div>
      </div>
      <dl className="facts">
        <div><dt>Média em {year}</dt><dd className="num">{stats ? formatCents(stats.averageCents) : '—'}</dd></div>
        <div><dt>Maior valor</dt><dd className="num">{stats ? formatCents(stats.highestCents) : '—'}</dd></div>
        <div><dt>Vencimento</dt><dd>Dia {expense.dueDay}</dd></div>
        <div><dt>Pago em {year}</dt><dd className="num">{formatCents(sumEntries(own).paidCents)}</dd></div>
        {expense.payPart && <div className="col-span-2"><dt>Qual salário paga</dt><dd>{PAY_PART_LABEL[expense.payPart]}</dd></div>}
      </dl>
      {stats && (
        <>
          <div className="months">
            {months.map((m) => {
              const cents = m <= current.month ? own.filter((b) => b.month === m).reduce((sum, b) => sum + (b.amountCents ?? 0), 0) : 0
              if (!cents) return <div key={m} />
              const text = `${monthName(m)}: ${formatCents(cents)}`
              return <div key={m} className={m === current.month ? 'on' : ''} tabIndex={0} role="img" data-tip={text} aria-label={text}><i style={{ height: `${Math.min(cents / stats.highestCents, 1) * 92}%` }} /></div>
            })}
          </div>
          <div className="axis grid-cols-12" aria-hidden>{months.map((m) => <span key={m}>{monthName(m).charAt(0).toUpperCase()}</span>)}</div>
        </>
      )}
      {progress && <div className="mt-5"><Progress loan={expense.kind === 'loan'} {...progress} /></div>}
      <Button variant="line" className="mt-5 w-full" onClick={onEdit}>Editar, encerrar ou excluir</Button>
    </div>
  )
}

export function ExpensesPage() {
  const { data, today } = useHomeData()
  const { detail } = useRoute()
  const [open, setOpen] = useState<Expense | 'new' | null>(null)
  const ended = (e: Expense) => e.lastMonth !== null && e.lastMonth < monthOf(today)
  const active = data.expenses.filter((e) => !ended(e))
  const past = data.expenses.filter(ended)
  const ordered = [...EXPENSE_KINDS.flatMap((kind) => active.filter((e) => e.kind === kind)), ...past]
  const chosen = data.expenses.find((e) => e.id === detail)
  const shown = chosen ?? ordered[0]

  const line = (e: Expense) => (
    <a key={e.id} href={`#despesas/${e.id}`} className="erow" aria-current={shown?.id === e.id ? 'true' : undefined}>
      <KindIcon kind={e.kind} />
      <span className="min-w-0">
        <span className="name block">{e.name}</span>
        <span className="sm muted">{[`Vence dia ${e.dueDay}`, e.beneficiary, data.nameOf(e.ownerId), e.lastMonth && `${ended(e) ? 'encerrada em' : 'até'} ${monthLabel(e.lastMonth).toLowerCase()}`].filter(Boolean).join(', ')}</span>
      </span>
      <span className="num val">{e.defaultAmountCents === null ? <span className="muted font-normal">Valor varia</span> : formatCents(e.defaultAmountCents)}</span>
    </a>
  )
  return (
    <>
      <PageTop title="Despesas" action="Nova despesa" onAction={() => setOpen('new')} />
      {!shown ? (
        <div className="panel"><Empty title="Nenhuma despesa cadastrada."><p className="muted max-w-md">Cadastre o que vocês pagam todo mês: cartões, contas, mensalidades, financiamentos e impostos.</p><Button onClick={() => setOpen('new')}>Cadastrar despesa</Button></Empty></div>
      ) : (
        <div className={`split ${chosen ? 'open' : ''}`}>
          <section className="panel overflow-hidden" aria-label="Despesas cadastradas">
            {EXPENSE_KINDS.filter((kind) => active.some((e) => e.kind === kind)).map((kind) => (
              <div key={kind}><div className="gh"><h2 className="text-sm">{KINDS_LABEL[kind]}</h2></div>{active.filter((e) => e.kind === kind).map(line)}</div>
            ))}
            {past.length > 0 && <details open={chosen !== undefined && ended(chosen)}><summary className="gh cursor-pointer">Encerradas ({past.length})</summary>{past.map(line)}</details>}
          </section>
          <aside className="panel" aria-label={`Detalhes de ${shown.name}`}><Detail expense={shown} onEdit={() => setOpen(shown)} /></aside>
        </div>
      )}
      {open && <ExpenseDialog expense={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </>
  )
}
