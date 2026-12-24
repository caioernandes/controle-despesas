import { useState } from 'react'
import { START, useHomeData } from '../../app/HomeData'
import { api } from '../../data/api'
import { EXPENSE_KINDS, readExpenseForm, type Expense, type ExpenseField, type ExpenseForm } from '../../domain/expense'
import { formatCents } from '../../domain/money'
import { dueDate } from '../../domain/month'
import { firstMonthFor, PAY_PARTS, partOf, type PayPart } from '../../domain/parts'
import { EndOrDelete } from '../../ui/EndOrDelete'
import { centsToInput, dateLabel, KIND_LABEL, monthLabel, monthName, PAY_PART_LABEL } from '../../ui/labels'
import { KIND_ICON } from '../../ui/marks'
import { ErrorText, Field, FormDialog, Select } from '../../ui/ui'
import { useAction } from '../../ui/useAction'

function toForm(expense: Expense | null): ExpenseForm {
  return {
    name: expense?.name ?? '',
    kind: expense?.kind ?? 'household',
    beneficiary: expense?.beneficiary ?? '',
    dueDay: expense ? String(expense.dueDay) : '',
    amount: centsToInput(expense?.defaultAmountCents ?? null),
    firstMonth: expense?.firstMonth.slice(0, 7) ?? '',
    lastMonth: expense?.lastMonth?.slice(0, 7) ?? '',
    installmentsTotal: expense?.installmentsTotal ? String(expense.installmentsTotal) : '',
    firstInstallment: expense?.firstInstallment ? String(expense.firstInstallment) : '1',
    ownerId: expense?.ownerId ?? '',
    payPart: expense?.payPart ?? '',
  }
}

export function ExpenseDialog({ expense, onClose }: { expense: Expense | null; onClose: () => void }) {
  const { data, current, reload } = useHomeData()
  const [typed, setTyped] = useState(() => toForm(expense))
  const [chosenFrom, setAmountFrom] = useState('')
  const [invalid, setInvalid] = useState<{ field: ExpenseField | 'amountFrom'; error: string } | null>(null)
  const [side, setSide] = useState(false)
  const { busy, error, run } = useAction(() => { onClose(); reload() })
  const set = (change: Partial<ExpenseForm>) => { setTyped((f) => ({ ...f, ...change })); setInvalid(null) }

  // Até a pessoa escolher, começa no primeiro vencimento que o salário em uso paga.
  const day = Number(typed.dueDay) >= 1 && Number(typed.dueDay) <= 31 ? Number(typed.dueDay) : 1
  const suggested = firstMonthFor(current.month > START ? current.month : START, day, typed.payPart || null).slice(0, 7)
  const form = { ...typed, firstMonth: typed.firstMonth || (expense ? '' : suggested) }
  const amountFrom = chosenFrom || (expense && suggested < expense.firstMonth.slice(0, 7) ? expense.firstMonth.slice(0, 7) : suggested)
  const read = readExpenseForm(form)
  const amountChanged = expense !== null && read.ok && read.value.defaultAmountCents !== expense.defaultAmountCents
  const slot = read.ok ? partOf(read.value.firstMonth, read.value.dueDay, read.value.payPart) : null
  const errorOf = (field: ExpenseField | 'amountFrom') => (invalid?.field === field ? invalid.error : undefined)

  function submit() {
    if (!read.ok) return setInvalid(read)
    setInvalid(null)
    const value = { ...read.value }
    if (!expense) return run(() => api.createExpense(value))
    if (amountChanged && !amountFrom) return setInvalid({ field: 'amountFrom', error: 'Informe a partir de qual mês vale o novo valor.' })
    // Financiamento encerrado antes do fim continua encerrado se as parcelas não mudaram.
    const samePlan = value.kind === 'loan' && value.firstMonth === expense.firstMonth
      && value.installmentsTotal === expense.installmentsTotal && value.firstInstallment === expense.firstInstallment
    if (samePlan) value.lastMonth = expense.lastMonth
    run(async () => {
      await api.updateExpense(expense.id, value)
      if (amountChanged) await api.changeDefaultAmount(expense.id, value.defaultAmountCents, `${amountFrom}-01`)
    })
  }

  return (
    <FormDialog title={expense ? 'Editar despesa' : 'Nova despesa'} onClose={onClose} onSubmit={submit} busy={busy}>
      <div className="kinds" role="group" aria-label="Tipo">
        {EXPENSE_KINDS.map((k) => {
          const Icon = KIND_ICON[k]
          return <button key={k} type="button" aria-pressed={form.kind === k} onClick={() => set({ kind: k })}><Icon size={22} aria-hidden />{KIND_LABEL[k]}</button>
        })}
      </div>
      <Field label="Nome" maxLength={80} placeholder="Ex.: Energia" value={form.name} onChange={(e) => set({ name: e.target.value })} error={errorOf('name')} />
      {form.kind === 'school' && <Field label="Aluno ou escola" maxLength={80} value={form.beneficiary} onChange={(e) => set({ beneficiary: e.target.value })} />}
      <Field
        label={form.kind === 'loan' ? 'Valor da parcela' : 'Valor de todo mês (opcional)'}
        inputMode="decimal"
        value={form.amount}
        onChange={(e) => set({ amount: e.target.value })}
        error={errorOf('amount')}
        hint={read.ok && read.value.defaultAmountCents !== null ? `Entendi: ${formatCents(read.value.defaultAmountCents)}` : 'Deixe vazio se o valor muda todo mês, como cartão e energia.'}
      />
      {amountChanged && (
        <Field label="O novo valor vale a partir de" type="month" value={amountFrom} onChange={(e) => setAmountFrom(e.target.value)} error={errorOf('amountFrom')} hint="Meses com pagamento ou ajustados à mão não mudam." />
      )}
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label="Dia do vencimento" inputMode="numeric" value={form.dueDay} onChange={(e) => set({ dueDay: e.target.value })} error={errorOf('dueDay')} />
        <Select label="De quem é" value={form.ownerId} onChange={(e) => set({ ownerId: e.target.value })}>
          <option value="">Família</option>
          {data.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </Select>
      </div>
      <Select label="Qual salário paga" value={form.payPart} onChange={(e) => set({ payPart: e.target.value as PayPart | '' })}>
        <option value="">Automático, pelo vencimento</option>
        {PAY_PARTS.map((p) => <option key={p} value={p}>{PAY_PART_LABEL[p]}</option>)}
      </Select>
      <Field
        label="Mês do primeiro vencimento"
        type="month"
        value={form.firstMonth}
        onChange={(e) => set({ firstMonth: e.target.value })}
        error={errorOf('firstMonth')}
        hint={read.ok && slot && form.dueDay ? `Vence em ${dateLabel(dueDate(read.value.firstMonth, read.value.dueDay))} e conta em ${monthName(slot.month)}.` : undefined}
      />
      {form.kind === 'loan' ? (
        <>
          <div className="grid grid-cols-2 items-start gap-3">
            <Field label="Parcela desse mês" inputMode="numeric" value={form.firstInstallment} onChange={(e) => set({ firstInstallment: e.target.value })} error={errorOf('firstInstallment')} />
            <Field label="Total de parcelas" inputMode="numeric" value={form.installmentsTotal} onChange={(e) => set({ installmentsTotal: e.target.value })} error={errorOf('installmentsTotal')} />
          </div>
          {read.ok && read.value.lastMonth && <p className="text-sm text-muted">Última parcela: {monthLabel(read.value.lastMonth)}</p>}
        </>
      ) : (
        <Field label="Último mês (opcional)" type="month" value={form.lastMonth} onChange={(e) => set({ lastMonth: e.target.value })} error={errorOf('lastMonth')} hint="Deixe vazio se não tem data para acabar." />
      )}
      {!side && <ErrorText>{error}</ErrorText>}
      {expense && (
        <EndOrDelete
          name={expense.name} thing="despesa" busy={busy} error={error} onToggle={setSide}
          startMonth={expense.firstMonth.slice(0, 7)} defaultMonth={amountFrom} lastMonth={expense.lastMonth?.slice(0, 7) ?? null}
          onEnd={(month) => run(() => api.endExpense(expense.id, `${month}-01`))}
          onDelete={() => run(() => api.deleteExpense(expense.id))}
        />
      )}
    </FormDialog>
  )
}
