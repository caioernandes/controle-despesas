import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { useHomeData, type BillRow } from '../../app/HomeData'
import { MonthStepper, PageTop } from '../../app/PageTop'
import { go, useRoute } from '../../app/route'
import { errorMessage } from '../../data/errors'
import { groupByUrgency, matchesSearch } from '../../domain/agenda'
import { balanceLabel, partBalances } from '../../domain/balance'
import { EXPENSE_KINDS, type Expense, type ExpenseKind } from '../../domain/expense'
import { formatCents } from '../../domain/money'
import type { Month } from '../../domain/month'
import { parseCents } from '../../domain/parse'
import { installmentIn } from '../../domain/schedule'
import { isOverdue, remainingCents, statusOf } from '../../domain/status'
import { sumEntries } from '../../domain/totals'
import { dayMonth, dueText, KIND_LABEL, KINDS_LABEL, PART_LABEL, statusView } from '../../ui/labels'
import { KindIcon, StatusTag } from '../../ui/marks'
import { Button, Empty, ErrorText, Segmented } from '../../ui/ui'
import { ExpenseDialog } from '../expenses/ExpenseDialog'
import { EntryDialog } from './EntryDialog'

function installmentText(expense: Expense, month: Month): string | null {
  if (!expense.installmentsTotal || !expense.firstInstallment) return null
  const number = installmentIn({ firstMonth: expense.firstMonth, total: expense.installmentsTotal, first: expense.firstInstallment }, month)
  return number === null ? null : `Parcela ${number} de ${expense.installmentsTotal}`
}

/** Valor preenchido na própria linha, com a mesma leitura do formulário. */
export function useInlineAmount(save: (cents: number) => Promise<unknown>) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  async function submit() {
    const read = parseCents(text)
    if (!read.ok) return setError(read.error)
    setError('')
    try {
      await save(read.cents)
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  return { text, error, setText: (next: string) => { setText(next); setError('') }, submit }
}

export function AmountInput({ label, value, invalid, onChange, onEnter }: { label: string; value: string; invalid: boolean; onChange: (text: string) => void; onEnter: () => void }) {
  return <input className="field" inputMode="decimal" placeholder="0,00" aria-label={label} aria-invalid={invalid || undefined} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') onEnter() }} />
}

function BillLine({ bill, onOpen }: { bill: BillRow; onOpen: () => void }) {
  const { data, today, pay, saveBill, busy } = useHomeData()
  const { expense } = bill
  const status = statusOf(bill)
  const inline = useInlineAmount((amountCents) => saveBill(bill, { ...bill, amountCents, amountEdited: true }))
  const detail = installmentText(expense, bill.month) ?? expense.beneficiary ?? KIND_LABEL[expense.kind]
  const done = status === 'paid' || status === 'no-charge'
  const by = bill.settledBy ? `, por ${data.nameOf(bill.settledBy)}` : ''
  return (
    <li className={`mrow ${done ? 'done' : ''}`}>
      <KindIcon kind={expense.kind} />
      <button type="button" className="open" onClick={onOpen} aria-label={`Abrir ${expense.name}`}>
        <span className="name block">{expense.name}</span>
        <span className="sm muted block truncate">{detail}, {data.nameOf(expense.ownerId)}</span>
      </button>
      <span className="extra muted sm">{status === 'partial' ? `Faltam ${formatCents(remainingCents(bill))}` : `Vence em ${dayMonth(bill.dueDate)}`}</span>
      <span className="st meta">
        <StatusTag view={statusView(bill, today)} />
        <span>{status === 'paid' && bill.paidOn ? `em ${dayMonth(bill.paidOn)}${by}` : status === 'no-charge' ? '' : dueText(bill.dueDate, today)}</span>
      </span>
      <span className="val num">
        {bill.amountCents === null
          ? <AmountInput label={`Valor de ${expense.name}`} value={inline.text} invalid={inline.error !== ''} onChange={inline.setText} onEnter={() => void inline.submit()} />
          : formatCents(bill.amountCents)}
      </span>
      <span className="act">
        {status === 'no-amount' && <Button small variant="line" disabled={busy} onClick={() => void inline.submit()} aria-label={`Salvar valor de ${expense.name}`}>Salvar</Button>}
        {(status === 'pending' || status === 'partial') && <Button small variant={isOverdue(bill, today) ? 'primary' : 'line'} disabled={busy} onClick={() => pay(bill)} aria-label={`Pagar ${expense.name}`}><Check size={18} aria-hidden />Pagar</Button>}
      </span>
      {inline.error && <div className="err"><ErrorText>{inline.error}</ErrorText></div>}
    </li>
  )
}

const VIEW_KEY = 'despesas-agrupar'
type View = 'status' | 'salary'
const ONLY = { vencidas: 'Só as vencidas', 'sem-valor': 'Só as sem valor' } as const

export function MonthPage() {
  const { data, month, today, current } = useHomeData()
  const { detail } = useRoute()
  const only = detail === 'vencidas' || detail === 'sem-valor' ? detail : null
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<ExpenseKind | ''>('')
  const [owner, setOwner] = useState('')
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'salary' ? 'salary' : 'status'))
  const [open, setOpen] = useState<BillRow | 'new' | null>(null)

  const all = data.bills.filter((b) => b.slot.month === month)
  const totals = sumEntries(all)
  const visible = all
    .filter((b) => (!kind || b.expense.kind === kind)
      && (!owner || (b.expense.ownerId ?? 'family') === owner)
      && matchesSearch(b.expense.name, query)
      && (only !== 'vencidas' || isOverdue(b, today))
      && (only !== 'sem-valor' || b.amountCents === null))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.expense.name.localeCompare(b.expense.name, 'pt-BR'))
  const clear = () => { setQuery(''); setKind(''); setOwner(''); if (only) go('mes') }

  const urgency = groupByUrgency(visible, today)
  const groups = view === 'status'
    ? ([['Vencidas', urgency.late], ['A vencer', urgency.upcoming], ['Pagas', urgency.done]] as const).map(([title, bills]) => {
      const sum = sumEntries(bills)
      return { title, bills, header: <><span>{title} <span className="muted">{bills.length}</span></span><span className="num">{formatCents(title === 'Pagas' ? sum.paidCents : sum.remainingCents)}</span></> }
    })
    : partBalances(month, data.bills, data.earnings).map((part) => {
      const title = PART_LABEL[part.slot.part]
      return {
        title,
        bills: visible.filter((b) => b.slot.part === part.slot.part),
        header: (
          <>
            <span>{title}<br /><span className="sm muted">Entra {formatCents(part.income.totalCents)}, contas {formatCents(part.expenses.totalCents)}{part.incomplete ? ', faltam valores' : ''}</span></span>
            <span className="text-right"><span className="sm muted">{balanceLabel(part.balanceCents, month, current.month)}</span><br /><span className="num">{formatCents(Math.abs(part.balanceCents))}</span></span>
          </>
        ),
      }
    })

  return (
    <>
      <PageTop title="Mês" action="Nova despesa" onAction={() => setOpen('new')}><MonthStepper /></PageTop>
      <dl className="panel sum" aria-label="Resumo do mês">
        <div><dt>Falta pagar</dt><dd className="num">{formatCents(totals.remainingCents)}</dd></div>
        <div><dt>Pago</dt><dd className="num">{formatCents(totals.paidCents)}</dd></div>
        <div><dt>Total do mês</dt><dd className="num">{formatCents(totals.totalCents)}</dd></div>
        <div><dt>Sem valor</dt><dd className="num">{totals.withoutAmount} de {totals.count}</dd></div>
      </dl>
      {all.length === 0 ? (
        <div className="panel"><Empty title="Nenhuma despesa neste mês."><Button onClick={() => setOpen('new')}>Cadastrar despesa</Button></Empty></div>
      ) : (
        <>
          <div className="tools">
            <input type="search" className="field" placeholder="Buscar despesa" aria-label="Buscar despesa" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className="field" aria-label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as ExpenseKind | '')}>
              <option value="">Todos os tipos</option>
              {EXPENSE_KINDS.map((k) => <option key={k} value={k}>{KINDS_LABEL[k]}</option>)}
            </select>
            <select className="field" aria-label="De quem" value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">De todos</option>
              <option value="family">Família</option>
              {data.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div className="tools">
            <Segmented label="Agrupar por" value={view} onChange={(next) => { setView(next); localStorage.setItem(VIEW_KEY, next) }} options={[['status', 'Por situação'], ['salary', 'Por salário']]} />
            {only && <Button small variant="line" onClick={() => go('mes')} aria-label={`${ONLY[only]}. Mostrar todas`}>{ONLY[only]}<X size={16} aria-hidden /></Button>}
          </div>
          <div className="panel">
            {visible.length === 0 ? (
              <Empty title={only && !query && !kind && !owner ? 'Nada por aqui: está tudo em dia.' : 'Nenhuma despesa encontrada.'}><Button variant="line" onClick={clear}>Mostrar todas</Button></Empty>
            ) : groups.filter((g) => g.bills.length > 0).map((g) => (
              <section key={g.title} aria-label={g.title}>
                <div className="gh">{g.header}</div>
                {/* A chave muda com a versão: a linha volta limpa depois de salvar. */}
                <ul>{g.bills.map((bill) => <BillLine key={`${bill.id}-${bill.version}`} bill={bill} onOpen={() => setOpen(bill)} />)}</ul>
              </section>
            ))}
          </div>
        </>
      )}
      {open === 'new' && <ExpenseDialog expense={null} onClose={() => setOpen(null)} />}
      {open && open !== 'new' && <EntryDialog bill={open} onClose={() => setOpen(null)} />}
    </>
  )
}
