import { useState } from 'react'
import { START, useHomeData } from '../../app/HomeData'
import { api } from '../../data/api'
import { readIncomeForm, type Income, type IncomeField, type IncomeForm } from '../../domain/income'
import { formatCents } from '../../domain/money'
import { firstMonthFor, incomePartOf, payDate } from '../../domain/parts'
import { EndOrDelete } from '../../ui/EndOrDelete'
import { centsToInput, dateLabel, monthName, spanText } from '../../ui/labels'
import { ErrorText, Field, FormDialog, Segmented, Select } from '../../ui/ui'
import { useAction } from '../../ui/useAction'

function toForm(income: Income | null, me: string): IncomeForm {
  return {
    name: income?.name ?? '',
    ownerId: income ? income.ownerId ?? '' : me,
    when: income && income.payDay !== null ? 'day' : 'last-business-day',
    payDay: income?.payDay ? String(income.payDay) : '',
    amount: centsToInput(income?.defaultAmountCents ?? null),
    firstMonth: income?.firstMonth.slice(0, 7) ?? '',
    lastMonth: income?.lastMonth?.slice(0, 7) ?? '',
    once: income !== null && income.firstMonth === income.lastMonth,
  }
}

export function IncomeDialog({ income, onClose }: { income: Income | null; onClose: () => void }) {
  const { data, current, reload } = useHomeData()
  const [typed, setTyped] = useState(() => toForm(income, data.me))
  const [chosenFrom, setAmountFrom] = useState('')
  const [invalid, setInvalid] = useState<{ field: IncomeField | 'amountFrom'; error: string } | null>(null)
  const [side, setSide] = useState(false)
  const { busy, error, run } = useAction(() => { onClose(); reload() })
  const set = (change: Partial<IncomeForm>) => { setTyped((f) => ({ ...f, ...change })); setInvalid(null) }

  const day = typed.when === 'last-business-day' ? 31 : Number(typed.payDay) >= 1 && Number(typed.payDay) <= 31 ? Number(typed.payDay) : 1
  const suggested = firstMonthFor(current.month > START ? current.month : START, day).slice(0, 7)
  const form = { ...typed, firstMonth: typed.firstMonth || (income ? '' : suggested) }
  const amountFrom = chosenFrom || (income && suggested < income.firstMonth.slice(0, 7) ? income.firstMonth.slice(0, 7) : suggested)
  const read = readIncomeForm(form)
  const amountChanged = income !== null && read.ok && read.value.defaultAmountCents !== income.defaultAmountCents
  const slot = read.ok ? incomePartOf(read.value.firstMonth, read.value.payDay) : null
  const errorOf = (field: IncomeField | 'amountFrom') => (invalid?.field === field ? invalid.error : undefined)

  function submit() {
    if (!read.ok) return setInvalid(read)
    setInvalid(null)
    const { value } = read
    if (!income) return run(() => api.createIncome(value))
    if (amountChanged && !amountFrom) return setInvalid({ field: 'amountFrom', error: 'Informe a partir de qual mês vale o novo valor.' })
    run(async () => {
      await api.updateIncome(income.id, value)
      if (amountChanged) await api.changeDefaultIncome(income.id, value.defaultAmountCents, `${amountFrom}-01`)
    })
  }

  return (
    <FormDialog title={income ? 'Editar renda' : 'Nova renda'} onClose={onClose} onSubmit={submit} busy={busy}>
      <Field label="Nome" maxLength={80} placeholder="Ex.: Salário do dia 20" value={form.name} onChange={(e) => set({ name: e.target.value })} error={errorOf('name')} />
      <Select label="De quem é" value={form.ownerId} onChange={(e) => set({ ownerId: e.target.value })}>
        {data.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        <option value="">Família</option>
      </Select>
      <Field
        label="Valor líquido (opcional)"
        inputMode="decimal"
        value={form.amount}
        onChange={(e) => set({ amount: e.target.value })}
        error={errorOf('amount')}
        hint={read.ok && read.value.defaultAmountCents !== null ? `Entendi: ${formatCents(read.value.defaultAmountCents)}` : 'O que cai na conta. Deixe vazio se muda todo mês.'}
      />
      {amountChanged && (
        <Field label="O novo valor vale a partir de" type="month" value={amountFrom} onChange={(e) => setAmountFrom(e.target.value)} error={errorOf('amountFrom')} hint="Meses já recebidos ou ajustados à mão não mudam." />
      )}
      <div className="grid gap-2">
        <span className="text-sm font-semibold">Quando cai</span>
        <Segmented label="Quando cai" value={form.when} onChange={(when) => set({ when })} options={[['last-business-day', 'Último dia útil'], ['day', 'Dia fixo']]} />
      </div>
      {form.when === 'day' && <Field label="Dia" inputMode="numeric" value={form.payDay} onChange={(e) => set({ payDay: e.target.value })} error={errorOf('payDay')} hint="No fim de semana, o app mostra a sexta-feira anterior." />}
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-accent" checked={form.once} onChange={(e) => set({ once: e.target.checked })} />
        Só uma vez, como 13º, férias ou uma venda
      </label>
      <Field
        label={form.once ? 'Mês em que cai' : 'Primeiro mês em que cai'}
        type="month"
        value={form.firstMonth}
        onChange={(e) => set({ firstMonth: e.target.value })}
        error={errorOf('firstMonth')}
        hint={read.ok && slot ? `Cai em ${dateLabel(payDate(read.value.firstMonth, read.value.payDay))} e entra em ${monthName(slot.month)}, para as ${spanText(slot)}.` : undefined}
      />
      {!form.once && <Field label="Último mês (opcional)" type="month" value={form.lastMonth} onChange={(e) => set({ lastMonth: e.target.value })} error={errorOf('lastMonth')} hint="Deixe vazio se não tem data para acabar." />}
      {!side && <ErrorText>{error}</ErrorText>}
      {income && (
        <EndOrDelete
          name={income.name} thing="renda" busy={busy} error={error} onToggle={setSide}
          startMonth={income.firstMonth.slice(0, 7)} defaultMonth={amountFrom} lastMonth={income.lastMonth?.slice(0, 7) ?? null}
          onEnd={(month) => run(() => api.endIncome(income.id, `${month}-01`))}
          onDelete={() => run(() => api.deleteIncome(income.id))}
        />
      )}
    </FormDialog>
  )
}
