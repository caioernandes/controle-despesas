import { Check, Contrast, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useHomeData, type BillRow } from '../../app/HomeData'
import { PageTop, YearStepper } from '../../app/PageTop'
import { go } from '../../app/route'
import { yearBalance, type Balance } from '../../domain/balance'
import { formatCents } from '../../domain/money'
import { monthsOfYear, semesterOf, type Month } from '../../domain/month'
import { hasAmount, sumEntries } from '../../domain/totals'
import { monthLabel, monthName, plainCents, shortMonth, statusView } from '../../ui/labels'
import { TONE_ICON } from '../../ui/marks'
import { Button, Empty } from '../../ui/ui'
import { ExpenseDialog } from '../expenses/ExpenseDialog'
import { EntryDialog } from '../month/EntryDialog'

const sumText = (bills: BillRow[]) => { const sum = sumEntries(bills); return hasAmount(sum) ? plainCents(sum.totalCents) : '—' }

export function YearPage() {
  const { data, month: selected, setMonth, today, current } = useHomeData()
  const [open, setOpen] = useState<BillRow | 'new' | null>(null)
  const [table, setTable] = useState(false)
  const year = Number(selected.slice(0, 4))
  const months = monthsOfYear(year)
  const bills = data.bills.filter((b) => months.includes(b.slot.month))
  const totals = yearBalance(year, data.bills, data.earnings)
  const expenses = data.expenses.filter((e) => bills.some((b) => b.expenseId === e.id))
  const nothing = bills.length === 0 && totals.year.income.count === 0
  const halves = [{ number: 1, months: months.slice(0, 6) }, { number: 2, months: months.slice(6) }] as const

  function cell(name: string, month: Month, own: BillRow[]) {
    return (
      <td key={month} className="c">
        {own.filter((b) => b.slot.month === month).map((bill) => {
          const view = statusView(bill, today)
          const Icon = ['paid', 'part', 'late'].includes(view.tone) ? TONE_ICON[view.tone] : null
          return (
            <button key={bill.id} type="button" className={`cell num ${Icon ? `t-${view.tone}` : view.tone === 'none' ? 'muted' : ''}`} onClick={() => setOpen(bill)}
              aria-label={`${name}, ${monthLabel(month)}: ${[bill.amountCents !== null && formatCents(bill.amountCents), view.text].filter(Boolean).join(', ')}`}>
              {Icon && <Icon size={12} strokeWidth={2.6} aria-hidden />}{bill.amountCents === null ? '—' : plainCents(bill.amountCents)}
            </button>
          )
        })}
      </td>
    )
  }

  const footer: [string, (b: Balance) => { cents: number | null; star?: boolean }][] = [
    ['Despesas', (b) => ({ cents: hasAmount(b.expenses) ? b.expenses.totalCents : null })],
    ['Renda', (b) => ({ cents: hasAmount(b.income) ? b.income.totalCents : null })],
    ['Sobra', (b) => ({ cents: b.known ? b.balanceCents : null, star: b.incomplete })],
  ]
  function total(key: string, balance: Balance | undefined, of: (b: Balance) => { cents: number | null; star?: boolean }, strong: boolean) {
    const { cents, star } = balance ? of(balance) : { cents: null }
    const text = cents === null ? '—' : plainCents(cents)
    return <td key={key} className={`num ${strong ? 'tot' : ''} ${cents !== null && cents < 0 ? 'neg' : ''}`}>{star && cents !== null ? <span className="star" aria-label={`${text}, incompleto`}>{text}</span> : text}</td>
  }

  const highest = Math.max(...[...totals.byMonth.values()].flatMap((b) => [b.income.totalCents, b.expenses.totalCents]), 1)
  return (
    <>
      <PageTop title="Ano" action="Nova despesa" onAction={() => setOpen('new')}><YearStepper /></PageTop>
      {nothing ? <div className="panel"><Empty title={`Nada cadastrado em ${year}.`}><Button onClick={() => setOpen('new')}>Cadastrar despesa</Button></Empty></div> : (
        <>
          <div className="tools">
            <div className={`leg ${table ? '' : 'wide'}`}>
              <span className="tag t-paid"><Check size={14} aria-hidden />Pago</span><span className="tag t-part"><Contrast size={14} aria-hidden />Parcial</span><span className="tag t-late"><TriangleAlert size={14} aria-hidden />Vencida</span><span className="muted">— Sem valor</span>
            </div>
            <Button small variant="line" className="narrow" onClick={() => setTable(!table)}>{table ? 'Ver resumo' : 'Ver tabela'}</Button>
          </div>
          <div className={`panel overflow-x-auto ${table ? '' : 'wide'}`} tabIndex={0} role="region" aria-label={`Tabela de ${year}`}>
            <table className="year">
              <thead>
                <tr>
                  <th scope="col">Despesa</th>
                  {halves.map((half) => [
                    ...half.months.map((m) => <th key={m} scope="col" className={m === current.month ? 'on' : undefined}>{shortMonth(m)}</th>),
                    <th key={half.number} scope="col">{half.number}º sem.</th>,
                  ])}
                  <th scope="col">Ano</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => {
                  const own = bills.filter((b) => b.expenseId === expense.id)
                  return (
                    <tr key={expense.id}>
                      <th scope="row" title={expense.name}>{expense.name}</th>
                      {halves.map((half) => [
                        ...half.months.map((m) => cell(expense.name, m, own)),
                        <td key={half.number} className="tot num">{sumText(own.filter((b) => semesterOf(b.slot.month) === half.number))}</td>,
                      ])}
                      <td className="tot num">{sumText(own)}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                {footer.map(([label, of]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {halves.map((half) => [
                      ...half.months.map((m) => total(m, totals.byMonth.get(m), of, false)),
                      total(String(half.number), totals.semesters[half.number], of, true),
                    ])}
                    {total('year', totals.year, of, true)}
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>
          {!table && (
            <section className="panel narrow" aria-label="Sobra por mês">
              <header><h2>Sobra por mês</h2><div className="leg"><span><i className="c-in" />Renda</span><span><i className="c-out" />Despesas</span></div></header>
              <ul className="in bars">
                {months.map((m) => {
                  const b = totals.byMonth.get(m)
                  if (!b) return null
                  return (
                    <li key={m}>
                      <button type="button" className={`min-h-12 text-left ${m === current.month ? 'font-bold' : ''}`} onClick={() => { setMonth(m); go('mes') }}
                        aria-label={`${monthName(m)}: renda ${formatCents(b.income.totalCents)}, despesas ${formatCents(b.expenses.totalCents)}. Abrir o mês`}>
                        {monthLabel(m).split(' ')[0]}
                      </button>
                      <span className="grid gap-0.5" aria-hidden>
                        <span className="b c-in h-[9px]!" style={{ width: `${(b.income.totalCents / highest) * 100}%` }} /><span className="b c-out h-[9px]!" style={{ width: `${(b.expenses.totalCents / highest) * 100}%` }} />
                      </span>
                      <span className={`num val ${b.known && b.balanceCents < 0 ? 'neg' : ''}`}>{b.known ? <>{b.incomplete && <span className="muted" title="Incompleto">*</span>}{formatCents(b.balanceCents)}</> : '—'}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          {totals.year.incomplete && <p className="sm muted mt-3">* Incompleto: ainda há contas ou rendas sem valor informado, que ficaram fora da sobra.</p>}
        </>
      )}
      {open === 'new' && <ExpenseDialog expense={null} onClose={() => setOpen(null)} />}
      {open && open !== 'new' && <EntryDialog bill={open} onClose={() => setOpen(null)} />}
    </>
  )
}
