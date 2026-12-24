import { useState } from 'react'
import { useHomeData, type BillRow } from '../../app/HomeData'
import { errorMessage } from '../../data/errors'
import { ConflictError, type Entry } from '../../data/types'
import { formatCents } from '../../domain/money'
import { parseCents } from '../../domain/parse'
import { PAY_PARTS, partOf, type PayPart } from '../../domain/parts'
import { centsToInput, dateLabel, monthName, PAY_PART_LABEL } from '../../ui/labels'
import { Button, ErrorText, Field, FormDialog, Select } from '../../ui/ui'

const read = (text: string) => (text.trim() ? parseCents(text) : null)
/** Mostra o que foi entendido enquanto se digita. */
function understood(text: string): string | undefined {
  const result = read(text)
  return result?.ok ? `Entendi: ${formatCents(result.cents)}` : undefined
}

export function EntryDialog({ bill, onClose }: { bill: BillRow; onClose: () => void }) {
  const { today, saveBill, busy, data } = useHomeData()
  const [seen, setSeen] = useState<Entry>(bill)
  const [amount, setAmount] = useState(centsToInput(seen.amountCents))
  const [paid, setPaid] = useState(seen.paidCents ? centsToInput(seen.paidCents) : '')
  const [paidOn, setPaidOn] = useState(seen.paidOn ?? today)
  const [note, setNote] = useState(seen.note ?? '')
  const [part, setPart] = useState<PayPart | ''>(seen.payPart ?? '')
  const [errors, setErrors] = useState<{ amount?: string; paid?: string; paidOn?: string; form?: string }>({})

  const amountRead = read(amount)
  const paidRead = read(paid)
  const missing = amountRead?.ok && paidRead?.ok ? amountRead.cents - paidRead.cents : 0
  const slot = partOf(bill.month, Number(bill.dueDate.slice(8)), (part || null) ?? bill.expense.payPart)

  function show(entry: Entry) {
    setSeen(entry)
    setAmount(centsToInput(entry.amountCents))
    setPaid(entry.paidCents ? centsToInput(entry.paidCents) : '')
    setPaidOn(entry.paidOn ?? today)
    setNote(entry.note ?? '')
    setPart(entry.payPart ?? '')
  }

  async function submit() {
    if (amountRead && !amountRead.ok) return setErrors({ amount: amountRead.error })
    if (paidRead && !paidRead.ok) return setErrors({ paid: paidRead.error })
    const amountCents = amountRead ? amountRead.cents : null
    const paidCents = paidRead ? paidRead.cents : 0
    if (paidCents > 0 && amountCents === null) return setErrors({ amount: 'Informe o valor do mês antes do pagamento.' })
    if (paidCents > 0 && !paidOn) return setErrors({ paidOn: 'Informe a data do pagamento.' })
    setErrors({})
    try {
      await saveBill(seen, {
        amountCents,
        amountEdited: seen.amountEdited || amountCents !== seen.amountCents,
        paidCents,
        paidOn: paidCents > 0 ? paidOn : null,
        note: note.trim() || null,
        payPart: part || null,
      })
      onClose()
    } catch (e) {
      if (e instanceof ConflictError) show(e.current as Entry)
      setErrors({ form: errorMessage(e) })
    }
  }

  return (
    <FormDialog title={bill.expense.name} onClose={onClose} onSubmit={() => void submit()} busy={busy}>
      <p className="text-sm text-muted">
        Vence em {dateLabel(bill.dueDate)}, conta em {monthName(slot.month)}.
        {seen.settledBy && seen.settledAt && ` Pagamento registrado por ${data.nameOf(seen.settledBy)} em ${new Date(seen.settledAt).toLocaleDateString('pt-BR')}.`}
      </p>
      <ErrorText>{errors.form}</ErrorText>
      <Field label="Valor do mês" inputMode="decimal" placeholder="Ex.: 1.234,56" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} hint={understood(amount) ?? 'Use 0 se não houver cobrança neste mês.'} />
      <Field label="Valor já pago" inputMode="decimal" placeholder="0,00" value={paid} onChange={(e) => setPaid(e.target.value)} error={errors.paid} hint={missing > 0 ? `${understood(paid)}, faltam ${formatCents(missing)}` : understood(paid)} />
      <div className="flex flex-wrap gap-2">
        <Button variant="line" disabled={!amountRead?.ok || amountRead.cents === 0} onClick={() => setPaid(amount)}>Paguei tudo</Button>
        {paid && <Button variant="line" onClick={() => setPaid('')}>Desfazer pagamento</Button>}
      </div>
      {paid && <Field label="Data do pagamento" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} error={errors.paidOn} />}
      <Select label="Qual salário paga, só neste mês" value={part} onChange={(e) => setPart(e.target.value as PayPart | '')}>
        <option value="">Como no cadastro da despesa</option>
        {PAY_PARTS.map((p) => <option key={p} value={p}>{PAY_PART_LABEL[p]}</option>)}
      </Select>
      <Field label="Observação" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  )
}
