import { Check, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useHomeData, type EarningRow } from '../../app/HomeData'
import { MonthStepper, PageTop } from '../../app/PageTop'
import { balanceLabel, monthBalance, sumIncome } from '../../domain/balance'
import { incomeStatusOf, type Income } from '../../domain/income'
import { formatCents } from '../../domain/money'
import { monthOf } from '../../domain/month'
import { dayMonth, incomeView, monthLabel, payDayText, relativeDay, spanText } from '../../ui/labels'
import { StatusTag } from '../../ui/marks'
import { Button, Empty, ErrorText } from '../../ui/ui'
import { AmountInput, useInlineAmount } from '../month/MonthPage'
import { IncomeDialog } from './IncomeDialog'
import { IncomeEntryDialog } from './IncomeEntryDialog'

function EarningLine({ earning, onOpen }: { earning: EarningRow; onOpen: () => void }) {
  const { data, today, receive, saveEarning, busy } = useHomeData()
  const { income } = earning
  const status = incomeStatusOf(earning)
  const inline = useInlineAmount((amountCents) => saveEarning(earning, { ...earning, amountCents, amountEdited: true }))
  const by = earning.settledBy ? `, por ${data.nameOf(earning.settledBy)}` : ''
  const expected = earning.expectedOn < today && status === 'pending'
    ? `esperada ${relativeDay(earning.expectedOn, today)}`
    : `${dayMonth(earning.expectedOn)}, ${relativeDay(earning.expectedOn, today)}`
  return (
    <li className={`mrow ${status === 'received' || status === 'none' ? 'done' : ''}`}>
      <span className="ico"><Wallet size={20} aria-hidden /></span>
      <button type="button" className="open" onClick={onOpen} aria-label={`Abrir ${income.name}`}>
        <span className="name block">{income.name}</span>
        <span className="sm muted block truncate">{data.nameOf(income.ownerId)}</span>
      </button>
      <span className="extra muted sm">Paga as {spanText(earning.slot)}</span>
      <span className="st meta">
        <StatusTag view={incomeView(earning)} />
        <span>{earning.receivedOn ? `em ${dayMonth(earning.receivedOn)}${by}` : status === 'none' ? '' : expected}</span>
      </span>
      <span className="val num">
        {earning.amountCents === null
          ? <AmountInput label={`Valor de ${income.name}`} value={inline.text} invalid={inline.error !== ''} onChange={inline.setText} onEnter={() => void inline.submit()} />
          : formatCents(earning.amountCents)}
      </span>
      <span className="act">
        {status === 'no-amount' && <Button small variant="line" disabled={busy} onClick={() => void inline.submit()} aria-label={`Salvar valor de ${income.name}`}>Salvar</Button>}
        {status === 'pending' && <Button small variant="line" disabled={busy} onClick={() => receive(earning)} aria-label={`Recebi ${income.name}`}><Check size={18} aria-hidden />Recebi</Button>}
      </span>
      {inline.error && <div className="err"><ErrorText>{inline.error}</ErrorText></div>}
    </li>
  )
}

export function IncomePage() {
  const { data, month, current, today } = useHomeData()
  const [entry, setEntry] = useState<EarningRow | null>(null)
  const [editing, setEditing] = useState<Income | 'new' | null>(null)
  const { income, expenses, balanceCents, known } = monthBalance(month, data.bills, data.earnings)
  const rows = data.earnings.filter((e) => e.slot.month === month)
    .sort((a, b) => (a.receivedOn ?? a.expectedOn).localeCompare(b.receivedOn ?? b.expectedOn))
  const isDone = (e: EarningRow) => ['received', 'none'].includes(incomeStatusOf(e))
  const groups = [['A receber', rows.filter((e) => !isDone(e))], ['Recebidas', rows.filter(isDone)]] as const
  const missing = [...data.bills.filter((b) => b.slot.month === month && b.amountCents === null).map((b) => b.expense.name), ...rows.filter((e) => e.amountCents === null).map((e) => e.income.name)]
  const ended = (i: Income) => i.lastMonth !== null && i.lastMonth < monthOf(today)

  return (
    <>
      <PageTop title="Renda" action="Nova renda" onAction={() => setEditing('new')}><MonthStepper /></PageTop>
      <dl className="panel sum" aria-label="Resumo da renda">
        <div><dt>Renda do mês</dt><dd className="num">{formatCents(income.totalCents)}</dd></div>
        <div><dt>Recebido</dt><dd className="num">{formatCents(income.receivedCents)}</dd></div>
        <div><dt>Despesas do mês</dt><dd className="num">{formatCents(expenses.totalCents)}</dd></div>
        <div><dt>{known ? balanceLabel(balanceCents, month, current.month) : 'Sobra'}</dt><dd className={`num ${known && balanceCents < 0 ? 'neg' : ''}`}>{known ? formatCents(Math.abs(balanceCents)) : '—'}</dd></div>
      </dl>
      <div className="panel">
        {rows.length === 0 ? (
          <Empty title="Nenhuma renda neste mês.">
            <p className="muted max-w-md">Cadastre cada salário separado, com o dia em que cai. O app calcula quanto sobra no mês e em cada parte.</p>
            <Button onClick={() => setEditing('new')}>Cadastrar renda</Button>
          </Empty>
        ) : groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
          <section key={title} aria-label={title}>
            <div className="gh"><span>{title} <span className="muted">{list.length}</span></span><span className="num">{formatCents(sumIncome(list).totalCents)}</span></div>
            <ul>{list.map((e) => <EarningLine key={`${e.id}-${e.version}`} earning={e} onOpen={() => setEntry(e)} />)}</ul>
          </section>
        ))}
      </div>
      {known && missing.length > 0 && <p className="sm muted mt-3">A sobra ainda não conta {missing.join(', ')}, sem valor informado.</p>}
      {data.incomes.length > 0 && (
        <section className="panel mt-5" aria-label="Rendas cadastradas">
          <div className="gh"><h2 className="text-sm">Rendas cadastradas</h2></div>
          {[...data.incomes].sort((a, b) => Number(ended(a)) - Number(ended(b))).map((i) => (
            <button key={i.id} type="button" className="erow" onClick={() => setEditing(i)}>
              <span className="ico"><Wallet size={20} aria-hidden /></span>
              <span className="min-w-0">
                <span className="name block">{i.name}</span>
                <span className="sm muted">{data.nameOf(i.ownerId)}. {i.firstMonth === i.lastMonth ? `Só em ${monthLabel(i.firstMonth).toLowerCase()}` : payDayText(i.payDay)}{i.lastMonth && i.firstMonth !== i.lastMonth ? `, ${ended(i) ? 'encerrada em' : 'até'} ${monthLabel(i.lastMonth).toLowerCase()}` : ''}</span>
              </span>
              <span className="num val">{i.defaultAmountCents === null ? <span className="muted font-normal">Valor varia</span> : formatCents(i.defaultAmountCents)}</span>
            </button>
          ))}
        </section>
      )}
      {entry && <IncomeEntryDialog earning={entry} onClose={() => setEntry(null)} onEdit={() => { setEditing(entry.income); setEntry(null) }} />}
      {editing && <IncomeDialog income={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}
