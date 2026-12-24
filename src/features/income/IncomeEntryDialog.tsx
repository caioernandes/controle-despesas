import { useState } from 'react'
import { useHomeData, type EarningRow } from '../../app/HomeData'
import { errorMessage } from '../../data/errors'
import { ConflictError, type IncomeEntry } from '../../data/types'
import { formatCents } from '../../domain/money'
import { parseCents } from '../../domain/parse'
import { centsToInput, monthName, spanText } from '../../ui/labels'
import { Button, ErrorText, Field, FormDialog } from '../../ui/ui'

export function IncomeEntryDialog({ earning, onClose, onEdit }: { earning: EarningRow; onClose: () => void; onEdit: () => void }) {
  const { data, today, saveEarning, busy } = useHomeData()
  const [seen, setSeen] = useState<IncomeEntry>(earning)
  const [amount, setAmount] = useState(centsToInput(seen.amountCents))
  const [receivedOn, setReceivedOn] = useState(seen.receivedOn ?? '')
  const [expectedOn, setExpectedOn] = useState(seen.expectedOn)
  const [note, setNote] = useState(seen.note ?? '')
  const [errors, setErrors] = useState<{ amount?: string; expectedOn?: string; form?: string }>({})
  const read = amount.trim() ? parseCents(amount) : null

  function show(entry: IncomeEntry) {
    setSeen(entry)
    setAmount(centsToInput(entry.amountCents))
    setReceivedOn(entry.receivedOn ?? '')
    setExpectedOn(entry.expectedOn)
    setNote(entry.note ?? '')
  }

  async function submit() {
    if (read && !read.ok) return setErrors({ amount: read.error })
    const amountCents = read ? read.cents : null
    if (receivedOn && !amountCents) return setErrors({ amount: 'Informe o valor que foi recebido.' })
    if (!expectedOn) return setErrors({ expectedOn: 'Informe a data prevista.' })
    setErrors({})
    try {
      await saveEarning(seen, {
        amountCents,
        amountEdited: seen.amountEdited || amountCents !== seen.amountCents,
        receivedOn: receivedOn || null,
        expectedOn,
        note: note.trim() || null,
      })
      onClose()
    } catch (e) {
      if (e instanceof ConflictError) show(e.current as IncomeEntry)
      setErrors({ form: errorMessage(e) })
    }
  }

  return (
    <FormDialog title={earning.income.name} onClose={onClose} onSubmit={() => void submit()} busy={busy}>
      <p className="text-sm text-muted">
        {data.nameOf(earning.ownerId)}, entra em {monthName(earning.slot.month)}, para as {spanText(earning.slot)}.
        {seen.settledBy && seen.settledAt && ` Recebimento registrado por ${data.nameOf(seen.settledBy)} em ${new Date(seen.settledAt).toLocaleDateString('pt-BR')}.`}
      </p>
      <ErrorText>{errors.form}</ErrorText>
      <Field label="Valor neste mês" inputMode="decimal" placeholder="Ex.: 3.100,00" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} hint={read?.ok ? `Entendi: ${formatCents(read.cents)}` : 'Use 0 se não entrar nada neste mês.'} />
      <Field label="Data prevista" type="date" value={expectedOn} onChange={(e) => setExpectedOn(e.target.value)} error={errors.expectedOn} hint="Corrija se cair em outro dia, por causa de um feriado, por exemplo." />
      {receivedOn
        ? <Field label="Recebida em" type="date" value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} />
        : <Button variant="line" onClick={() => setReceivedOn(today)}>Já recebi</Button>}
      {receivedOn && <Button variant="line" onClick={() => setReceivedOn('')}>Desfazer recebimento</Button>}
      <Field label="Observação" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <button type="button" className="link min-h-11 justify-self-start" onClick={onEdit}>Editar o cadastro desta renda</button>
    </FormDialog>
  )
}
