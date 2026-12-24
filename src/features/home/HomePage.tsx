import { Check, Pencil, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useHomeData, type BillRow } from '../../app/HomeData'
import { MonthStepper, PageTop } from '../../app/PageTop'
import { dueByDay, groupByUrgency, toSettle } from '../../domain/agenda'
import { balanceLabel, isCoveredBy, isDueBeforePay, monthBalance, partBalances, partDate, yearBalance, type PartBalance } from '../../domain/balance'
import { periodProgress } from '../../domain/expense'
import { formatCents } from '../../domain/money'
import { addMonths, monthsOfYear } from '../../domain/month'
import { isOverdue, remainingCents, statusOf } from '../../domain/status'
import { compareMonths, hasAmount, totalsByKind } from '../../domain/totals'
import { niceCeiling, SplitBar } from '../../ui/charts'
import { dayMonth, dueText, KINDS_LABEL, monthName, PART_LABEL, plural, relativeDay, spanText, statusView } from '../../ui/labels'
import { KindIcon, StatusTag } from '../../ui/marks'
import { Button, Empty } from '../../ui/ui'
import { EntryDialog } from '../month/EntryDialog'
import { ExpenseDialog } from '../expenses/ExpenseDialog'

/** "Cartão Preto", ou "3 despesas" quando são várias. */
const missingText = (names: string[]) => (names.length === 1 ? names[0] : `${names.length} valores`)

function PartCard({ part, other }: { part: PartBalance; other: PartBalance }) {
  const { data, today, current, month } = useHomeData()
  const inUse = part.slot.month === current.month && part.slot.part === current.part
  const fell = part.payDate <= today
  const missing = [
    ...data.bills.filter((b) => b.slot.month === month && b.slot.part === part.slot.part && b.amountCents === null).map((b) => b.expense.name),
    ...data.earnings.filter((e) => e.slot.month === month && e.slot.part === part.slot.part && e.amountCents === null).map((e) => e.income.name),
  ]
  return (
    <section className={`part ${inUse ? 'cur' : ''}`} aria-label={PART_LABEL[part.slot.part]}>
      <div className="pair items-center"><h2>{PART_LABEL[part.slot.part]}</h2>{inUse && <span className="pill">Em uso</span>}</div>
      <p className="sm muted">
        {fell ? 'Caiu' : 'Cai'} em {dayMonth(part.payDate)}{inUse || part.slot.month === current.month ? fell ? '' : `, ${relativeDay(part.payDate, today)}` : ''}, paga as {spanText(part.slot)}
      </p>
      <dl>
        <div><dt className="muted">Entra</dt><dd className="num">{hasAmount(part.income) ? formatCents(part.income.totalCents) : '—'}</dd></div>
        {part.byOwner.map(([owner, cents]) => (
          <div key={owner} className="sub"><dt className="muted">{data.nameOf(owner)}</dt><dd className="num">{formatCents(cents)}</dd></div>
        ))}
        <div><dt className="muted">Contas</dt><dd className="num">{hasAmount(part.expenses) ? formatCents(part.expenses.totalCents) : '—'}</dd></div>
      </dl>
      <p className="sm muted">{balanceLabel(part.balanceCents, month, current.month)}</p>
      <p className="so num">{formatCents(Math.abs(part.balanceCents))}</p>
      {missing.length > 0 && <p className="sm muted">Ainda sem contar {missingText(missing)}</p>}
      {isCoveredBy(part, other) && <p className="sm">A sobra da outra parte cobre.</p>}
    </section>
  )
}

function Hero() {
  const { data, month, current } = useHomeData()
  const balance = monthBalance(month, data.bills, data.earnings)
  const { income, expenses } = balance
  const bills = data.bills.filter((b) => b.slot.month === month)
  const { today } = useHomeData()
  const late = groupByUrgency(bills, today).late.length
  const missing = [
    ...bills.filter((b) => b.amountCents === null).map((b) => b.expense.name),
    ...data.earnings.filter((e) => e.slot.month === month && e.amountCents === null).map((e) => e.income.name),
  ]
  const scale = Math.max(income.totalCents, expenses.totalCents, expenses.paidCents, 1)
  const [first, second] = partBalances(month, data.bills, data.earnings)
  return (
    <section className="hero" aria-label="Resumo do mês">
      <div>
        <p className="muted">{balance.known ? balanceLabel(balance.balanceCents, month, current.month) : 'Falta pagar'} em {monthName(month)}</p>
        <p className="big num">{formatCents(balance.known ? Math.abs(balance.balanceCents) : expenses.remainingCents)}</p>
        {missing.length > 0 && <p className="note">Ainda sem contar {missingText(missing)}, sem valor informado.</p>}
        <div className="flow">
          {balance.known && (
            <div>
              <div className="pair"><b className="font-semibold">Entra</b><b className="num font-semibold">{formatCents(income.totalCents)}</b></div>
              <SplitBar label={`Recebido ${formatCents(income.receivedCents)}, a receber ${formatCents(income.pendingCents)}`} scale={scale} parts={[['fin', income.receivedCents], ['fin2', income.pendingCents]]} />
              <div className="pair sm"><span><span className="muted">Recebido</span> <span className="num">{formatCents(income.receivedCents)}</span></span><span><span className="muted">A receber</span> <span className="num">{formatCents(income.pendingCents)}</span></span></div>
            </div>
          )}
          <div>
            <div className="pair"><b className="font-semibold">Sai</b><b className="num font-semibold">{formatCents(expenses.totalCents)}</b></div>
            <SplitBar label={`Pago ${formatCents(expenses.paidCents)}, falta pagar ${formatCents(expenses.remainingCents)}`} scale={scale} parts={[['fpaid', expenses.paidCents], ['fdue', expenses.remainingCents]]} />
            <div className="pair sm"><span><span className="muted">Pago</span> <span className="num">{formatCents(expenses.paidCents)}</span></span><span><span className="muted">Falta pagar</span> <span className="num">{formatCents(expenses.remainingCents)}</span></span></div>
          </div>
        </div>
        <div className="flags">
          {late > 0 && <a href="#mes/vencidas" className="text-[#ffb3a7]"><TriangleAlert size={17} aria-hidden />{plural(late, 'vencida', 'vencidas')}</a>}
          {expenses.withoutAmount > 0 && <a href="#mes/sem-valor"><Pencil size={17} aria-hidden />{expenses.withoutAmount} sem valor</a>}
          {income.withoutAmount > 0 && <a href="#renda"><Pencil size={17} aria-hidden />{plural(income.withoutAmount, 'renda sem valor', 'rendas sem valor')}</a>}
        </div>
      </div>
      {balance.known ? (
        <div className="parts"><PartCard part={first} other={second} /><PartCard part={second} other={first} /></div>
      ) : (
        <div className="part content-center items-start justify-center gap-3">
          <h2>{income.count > 0 ? 'Falta o valor da renda' : 'Quanto vai sobrar?'}</h2>
          <p className="muted">{income.count > 0 ? 'Informe quanto entra neste mês para ver a sobra e quanto resta de cada parte do salário.' : 'Cadastre o que entra, como os salários, para ver a sobra do mês e de cada parte do salário.'}</p>
          <a href="#renda" className="btn">{income.count > 0 ? 'Informar valor' : 'Cadastrar renda'}</a>
        </div>
      )}
    </section>
  )
}

function ToSettle({ onOpen }: { onOpen: (bill: BillRow) => void }) {
  const { data, month, current, today, pay, busy } = useHomeData()
  const rows = toSettle(month, current.month, data.bills, today)
  return (
    <section className="panel" aria-label="Para resolver">
      <header><h2>Para resolver</h2><a href="#mes" className="link sm">Ver o mês inteiro</a></header>
      {rows.length === 0 ? <Empty title="Nada a pagar neste mês." /> : (
        <ul className="mt-3">
          {rows.map((bill) => (
            <li key={bill.id} className="row">
              <KindIcon kind={bill.expense.kind} />
              <div className="what min-w-0">
                <button type="button" onClick={() => onOpen(bill)} className="name block max-w-full text-left">{bill.expense.name}</button>
                <p className="meta"><StatusTag view={statusView(bill, today)} /><span className="whitespace-nowrap">{dueText(bill.dueDate, today)}</span></p>
                {(bill.slot.month !== month || isDueBeforePay(bill, data.earnings)) && (
                  <p className="sm muted">
                    {[
                      bill.slot.month !== month && `Conta em ${monthName(bill.slot.month)}`,
                      isDueBeforePay(bill, data.earnings) && `Vence antes do salário de ${dayMonth(partDate(bill.slot, data.earnings))}`,
                    ].filter(Boolean).join('. ')}
                  </p>
                )}
              </div>
              <span className="val num">{bill.amountCents === null ? '—' : formatCents(remainingCents(bill))}</span>
              {bill.amountCents === null
                ? <Button small variant="line" onClick={() => onOpen(bill)} aria-label={`Informar valor de ${bill.expense.name}`}><span className="wide">Informar valor</span><span className="narrow">Valor</span></Button>
                : <Button small variant={isOverdue(bill, today) ? 'primary' : 'line'} disabled={busy} onClick={() => pay(bill)} aria-label={`Pagar ${bill.expense.name}`}><Check size={18} aria-hidden />Pagar</Button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DueChart() {
  const { data, month, today } = useHomeData()
  const days = dueByDay(month, data.bills)
  const top = niceCeiling(Math.max(...days.map((d) => d.bills.reduce((sum, b) => sum + (b.amountCents ?? 0), 0))))
  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }
  const now = days.findIndex((d) => d.date === today)
  const nowLeft = ((now + 0.5) / days.length) * 100
  // A escala ocupa 78% da altura; o resto é espaço para os números e a marca de hoje.
  const height = (cents: number) => (cents / top) * 78
  return (
    <section className="panel" aria-label="Vencimentos do mês">
      <header>
        <h2>Vencimentos do mês</h2>
        <div className="leg"><span><i className="bg-[var(--chart-paid)]" />Pago</span><span><i className="bg-[var(--chart-due)]" />A pagar</span><span><i className="bg-[var(--chart-late)]" />Vencido</span></div>
      </header>
      <div className="in">
        <div className="days" style={columns}>
          {[1, 0.5].map((x) => <div key={x} className="grid-line" style={{ bottom: `${height(top * x)}%` }}><span>{((top * x) / 100).toLocaleString('pt-BR')}</span></div>)}
          {now >= 0 && <div className="now" style={{ left: `${nowLeft}%` }}><span style={nowLeft > 50 ? { right: 7 } : { left: 7 }}>hoje</span></div>}
          {days.map(({ date, bills }) => {
            if (bills.length === 0) return <div key={date} className="day" />
            const lines = bills.map((b) => `${b.expense.name}: ${b.amountCents === null ? 'sem valor' : `${formatCents(b.amountCents)}, ${statusView(b, today).text.toLowerCase()}`}`)
            return (
              <div key={date} className="day" tabIndex={0} role="img" data-tip={[dayMonth(date), ...lines].join('\n')} aria-label={`${dayMonth(date)}. ${lines.join('; ')}`}>
                {bills.filter((b) => b.amountCents !== 0).map((b) => (
                  b.amountCents === null ? <i key={b.id} className="none" />
                    : <i key={b.id} className={statusOf(b) === 'paid' ? 'paid' : isOverdue(b, today) ? 'late' : ''} style={{ height: `${Math.max(height(b.amountCents), 2)}%` }} />
                ))}
              </div>
            )
          })}
        </div>
        <div className="axis" style={columns} aria-hidden>
          {days.map(({ date }, i) => { const day = Number(date.slice(8)); return <span key={date}>{i === 0 || day === 1 || (day % 5 === 0 && day < 28) ? day : ''}</span> })}
        </div>
      </div>
    </section>
  )
}

function ByKind() {
  const { data, month } = useHomeData()
  const kinds = totalsByKind(data.bills.filter((b) => b.slot.month === month).map((b) => ({ ...b, kind: b.expense.kind })))
  const total = kinds.reduce((sum, [, cents]) => sum + cents, 0)
  if (!kinds[0]) return null
  const highest = kinds[0][1]
  return (
    <section className="panel" aria-label="Para onde vai">
      <header><h2>Para onde vai</h2></header>
      <ul className="in bars">
        {kinds.map(([kind, cents]) => (
          <li key={kind} data-tip={`${KINDS_LABEL[kind]}\n${Math.round((cents / total) * 100)}% das despesas do mês`}>
            <span>{KINDS_LABEL[kind]}</span><span className="b" style={{ width: `${(cents / highest) * 100}%` }} /><span className="num val">{formatCents(cents)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function InAndOut() {
  const { data, month, current } = useHomeData()
  const year = Number(month.slice(0, 4))
  const { byMonth } = yearBalance(year, data.bills, data.earnings)
  const until = month > current.month ? month : current.month
  const months = monthsOfYear(year)
  const shown = months.flatMap((m) => { const b = byMonth.get(m); return b && m <= until ? [b] : [] })
  const top = Math.max(...shown.map((b) => Math.max(b.income.totalCents, b.expenses.totalCents)), 1)
  const compared = compareMonths(monthBalance(month, data.bills, data.earnings).expenses, monthBalance(addMonths(month, -1), data.bills, data.earnings).expenses)
  const [now, before] = [monthName(month), monthName(addMonths(month, -1))]
  return (
    <section className="panel" aria-label="Entra e sai">
      <header><h2>Entra e sai</h2><div className="leg"><span><i className="c-in" />Renda</span><span><i className="c-out" />Despesas</span></div></header>
      <div className="in">
        {compared && (
          <p className="sm muted mb-2">
            {'missing' in compared ? `Falta informar ${plural(compared.missing, 'valor', 'valores')} para comparar as despesas de ${now} com as de ${before}.`
              : compared.diffCents === 0 ? `As despesas de ${now} são iguais às de ${before}.`
                : `As despesas de ${now} estão ${formatCents(Math.abs(compared.diffCents))} ${compared.diffCents < 0 ? 'abaixo' : 'acima'} das de ${before}.`}
          </p>
        )}
        <div className="duo">
          {months.map((m) => {
            const b = byMonth.get(m)
            if (!b || m > until || b.income.count + b.expenses.count === 0) return <div key={m} />
            const lines = [
              `Renda: ${b.known ? formatCents(b.income.totalCents) : 'sem valor'}`, `Despesas: ${formatCents(b.expenses.totalCents)}`,
              ...(b.known ? [`${balanceLabel(b.balanceCents, m, current.month)}: ${formatCents(Math.abs(b.balanceCents))}${b.incomplete ? ' (incompleto)' : ''}`] : []),
            ]
            return (
              <div key={m} tabIndex={0} role="img" data-tip={[monthName(m), ...lines].join('\n')} aria-label={`${monthName(m)}. ${lines.join('; ')}`}>
                <i className="c-in" style={{ height: `${(b.income.totalCents / top) * 92}%` }} /><i className="c-out" style={{ height: `${(b.expenses.totalCents / top) * 92}%` }} />
              </div>
            )
          })}
        </div>
        <div className="axis grid-cols-12" aria-hidden>{months.map((m) => <span key={m}>{monthName(m).charAt(0).toUpperCase()}</span>)}</div>
      </div>
    </section>
  )
}

function Commitments() {
  const { data } = useHomeData()
  const rows = data.expenses.flatMap((expense) => {
    if (expense.kind !== 'school' && expense.kind !== 'loan') return []
    const progress = periodProgress(expense, data.settled.filter((e) => e.expenseId === expense.id))
    return progress && progress.left > 0 ? [{ expense, progress }] : []
  })
  if (rows.length === 0) return null
  return (
    <section className="panel" aria-label="Compromissos">
      <header><h2>Compromissos</h2></header>
      <div className="in grid gap-4">
        {rows.map(({ expense, progress }) => <Progress key={expense.id} name={expense.name} loan={expense.kind === 'loan'} {...progress} />)}
      </div>
    </section>
  )
}

export function Progress({ name, loan, paid, left, total, leftCents }: { name?: string; loan: boolean; paid: number; left: number; total: number; leftCents: number | null }) {
  return (
    <div>
      <div className="pair"><b className="name">{name ?? 'Andamento'}</b><span className="num">{paid} de {total} pagas</span></div>
      <div className="prog" role="img" aria-label={`${paid} de ${total} pagas`}><i style={{ width: `${(paid / Math.max(total, 1)) * 100}%` }} /></div>
      <p className="sm muted">
        {left === 0 ? 'Tudo pago.' : left === 1 ? 'Falta 1' : `Faltam ${left}`}{left > 0 && leftCents !== null && `, somando ${formatCents(leftCents)} pelo valor atual`}{left > 0 && '.'}
        {loan && left > 0 && ' Não é o saldo para quitar no banco.'}
      </p>
    </div>
  )
}

function FirstSteps({ onNew }: { onNew: () => void }) {
  return (
    <section className="panel p-6">
      <h2 className="text-xl">Comece por aqui</h2>
      <ol className="mt-4 grid list-decimal gap-3 pl-5">
        <li><b className="font-semibold">Cadastre a renda</b>, uma para cada salário: a do dia 20, a do último dia útil e as da outra pessoa.</li>
        <li><b className="font-semibold">Cadastre as despesas</b>: cartões, contas da casa, escola, financiamentos e impostos.</li>
        <li><b className="font-semibold">Volte ao Início</b> para ver quanto sobra no mês e em cada parte do salário.</li>
      </ol>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href="#renda" className="btn">Cadastrar renda</a>
        <Button variant="line" onClick={onNew}>Cadastrar despesa</Button>
      </div>
    </section>
  )
}

export function HomePage() {
  const { data, month } = useHomeData()
  const [open, setOpen] = useState<BillRow | 'new' | null>(null)
  const empty = data.expenses.length === 0 && data.incomes.length === 0
  const hasBills = data.bills.some((b) => b.slot.month === month)
  return (
    <>
      <PageTop title="Início" action="Nova despesa" onAction={() => setOpen('new')}>{!empty && <MonthStepper />}</PageTop>
      {empty ? <FirstSteps onNew={() => setOpen('new')} /> : (
        <>
          <Hero />
          <div className="cols">
            <div className="stack"><ToSettle onOpen={setOpen} /></div>
            <div className="stack">{hasBills && <><DueChart /><ByKind /></>}<InAndOut /><Commitments /></div>
          </div>
        </>
      )}
      {open === 'new' && <ExpenseDialog expense={null} onClose={() => setOpen(null)} />}
      {open && open !== 'new' && <EntryDialog bill={open} onClose={() => setOpen(null)} />}
    </>
  )
}
