import { useState, type FormEvent } from 'react'
import { api } from '../../data/api'
import { errorMessage } from '../../data/errors'
import { EXPENSE_KINDS, readExpenseForm, type Expense, type ExpenseForm, type ExpenseKind } from '../../domain/expense'
import { formatCents } from '../../domain/money'
import { monthOf, toIsoDate } from '../../domain/month'
import { centsToInput, KIND_LABEL, monthLabel } from '../../ui/labels'
import { Button, Dialog, ErrorText, Field, Select } from '../../ui/ui'

/** O controle começa em janeiro de 2027 (spec 001, D1). */
const START = '2027-01'

function currentMonth(): string {
  const now = monthOf(toIsoDate(new Date())).slice(0, 7)
  return now > START ? now : START
}

function toForm(expense: Expense | null): ExpenseForm {
  return {
    name: expense?.name ?? '',
    kind: expense?.kind ?? 'household',
    beneficiary: expense?.beneficiary ?? '',
    dueDay: expense ? String(expense.dueDay) : '',
    amount: centsToInput(expense?.defaultAmountCents ?? null),
    firstMonth: expense?.firstMonth.slice(0, 7) ?? currentMonth(),
    lastMonth: expense?.lastMonth?.slice(0, 7) ?? '',
    installmentsTotal: expense?.installmentsTotal ? String(expense.installmentsTotal) : '',
    firstInstallment: expense?.firstInstallment ? String(expense.firstInstallment) : '1',
    ownerId: '',
    payPart: '',
  }
}

interface Props { expense: Expense | null; onClose: () => void; onSaved: () => void }

export function ExpenseDialog({ expense, onClose, onSaved }: Props) {
  const [form, setForm] = useState(() => toForm(expense))
  const [amountFrom, setAmountFrom] = useState(currentMonth)
  const [endMonth, setEndMonth] = useState(currentMonth)
  const [panel, setPanel] = useState<'end' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (change: Partial<ExpenseForm>) => setForm((f) => ({ ...f, ...change }))
  const toggle = (next: 'end' | 'delete') => { setPanel(panel === next ? null : next); setError('') }

  const read = readExpenseForm(form)
  const amountChanged = expense !== null && read.ok && read.value.defaultAmountCents !== expense.defaultAmountCents

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setPanel(null)
    if (!read.ok) return setError(read.error)
    const value = { ...read.value }
    if (!expense) return void run(() => api.createExpense(value))
    if (amountChanged && !amountFrom) return setError('Informe a partir de qual mês vale o novo valor.')
    // Financiamento encerrado antes do fim continua encerrado se as parcelas não mudaram.
    const samePlan = value.kind === 'loan' && value.firstMonth === expense.firstMonth
      && value.installmentsTotal === expense.installmentsTotal && value.firstInstallment === expense.firstInstallment
    if (samePlan) value.lastMonth = expense.lastMonth
    void run(async () => {
      await api.updateExpense(expense.id, value)
      if (amountChanged) await api.changeDefaultAmount(expense.id, value.defaultAmountCents, `${amountFrom}-01`)
    })
  }

  function end() {
    if (!expense) return
    const last = `${endMonth}-01`
    if (last < expense.firstMonth) return setError('O último mês não pode ser antes do primeiro.')
    if (expense.lastMonth && last > expense.lastMonth) return setError(`Esta despesa já termina em ${monthLabel(expense.lastMonth)}.`)
    void run(() => api.endExpense(expense.id, last))
  }

  return (
    <Dialog title={expense ? 'Editar despesa' : 'Nova despesa'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Select label="Tipo" value={form.kind} onChange={(e) => set({ kind: e.target.value as ExpenseKind })}>
          {EXPENSE_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </Select>
        <Field label="Nome" maxLength={80} placeholder="Ex.: Energia" value={form.name} onChange={(e) => set({ name: e.target.value })} />
        {form.kind === 'school' && <Field label="Aluno ou escola" maxLength={80} value={form.beneficiary} onChange={(e) => set({ beneficiary: e.target.value })} />}
        <Field label="Dia do vencimento" inputMode="numeric" value={form.dueDay} onChange={(e) => set({ dueDay: e.target.value })} />
        <Field
          label={form.kind === 'loan' ? 'Valor da parcela' : 'Valor de todo mês (opcional)'}
          inputMode="decimal"
          value={form.amount}
          onChange={(e) => set({ amount: e.target.value })}
          hint={read.ok && read.value.defaultAmountCents !== null ? `Entendi: ${formatCents(read.value.defaultAmountCents)}` : 'Deixe vazio se o valor muda todo mês, como cartão e energia.'}
        />
        {amountChanged && (
          <Field label="O novo valor vale a partir de" type="month" value={amountFrom} onChange={(e) => setAmountFrom(e.target.value)} hint="Meses com pagamento ou ajustados à mão não mudam." />
        )}
        <Field label="Primeiro mês" type="month" value={form.firstMonth} onChange={(e) => set({ firstMonth: e.target.value })} />
        {form.kind === 'loan' ? (
          <>
            <div className="grid grid-cols-2 items-end gap-3">
              <Field label="Parcela do primeiro mês" inputMode="numeric" value={form.firstInstallment} onChange={(e) => set({ firstInstallment: e.target.value })} />
              <Field label="Total de parcelas" inputMode="numeric" value={form.installmentsTotal} onChange={(e) => set({ installmentsTotal: e.target.value })} />
            </div>
            {read.ok && read.value.lastMonth && <p className="text-sm text-muted">Última parcela: {monthLabel(read.value.lastMonth)}</p>}
          </>
        ) : (
          <Field label="Último mês (opcional)" type="month" value={form.lastMonth} onChange={(e) => set({ lastMonth: e.target.value })} hint="Deixe vazio se não tem data para acabar." />
        )}
        {!panel && <ErrorText>{error}</ErrorText>}
        <Button type="submit" disabled={busy} className="w-full">Salvar</Button>
      </form>

      {expense && (
        <div className="mt-6 space-y-3 border-t border-line pt-4">
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" aria-expanded={panel === 'end'} onClick={() => toggle('end')}>Encerrar</Button>
            <Button variant="danger" className="flex-1" aria-expanded={panel === 'delete'} onClick={() => toggle('delete')}>Excluir</Button>
          </div>
          {panel === 'end' && (
            <div className="space-y-3">
              <Field label="Último mês com esta despesa" type="month" value={endMonth} onChange={(e) => setEndMonth(e.target.value)} hint="Os meses seguintes saem da lista, com os valores já informados neles. O histórico até aqui fica." />
              <ErrorText>{error}</ErrorText>
              <Button disabled={busy || !endMonth} className="w-full" onClick={end}>Confirmar encerramento</Button>
            </div>
          )}
          {panel === 'delete' && (
            <div className="space-y-3">
              <p className="text-sm">Exclui “{expense.name}” de todos os meses, sem volta. Só é possível se não houver nenhum pagamento.</p>
              <ErrorText>{error}</ErrorText>
              <Button variant="danger" disabled={busy} className="w-full" onClick={() => void run(() => api.deleteExpense(expense.id))}>Excluir definitivamente</Button>
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}
