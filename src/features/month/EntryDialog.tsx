import { useState, type FormEvent } from 'react'
import { api } from '../../data/api'
import { errorMessage } from '../../data/errors'
import type { Entry } from '../../data/types'
import { formatCents } from '../../domain/money'
import { toIsoDate } from '../../domain/month'
import { parseCents } from '../../domain/parse'
import { centsToInput, dateLabel, monthLabel } from '../../ui/labels'
import { Button, Dialog, ErrorText, Field } from '../../ui/ui'

interface Props { entry: Entry; name: string; onClose: () => void; onSaved: () => void }

const read = (text: string) => (text.trim() ? parseCents(text) : null)
/** Mostra o que foi entendido enquanto se digita. */
function understood(text: string): string | undefined {
  const result = read(text)
  if (!result) return undefined
  return result.ok ? `Entendi: ${formatCents(result.cents)}` : result.error
}

export function EntryDialog({ entry, name, onClose, onSaved }: Props) {
  const [amount, setAmount] = useState(centsToInput(entry.amountCents))
  const [paid, setPaid] = useState(entry.paidCents ? centsToInput(entry.paidCents) : '')
  const [paidOn, setPaidOn] = useState(entry.paidOn ?? toIsoDate(new Date()))
  const [note, setNote] = useState(entry.note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const amountRead = read(amount)
  const paidRead = read(paid)
  const missing = amountRead?.ok && paidRead?.ok ? amountRead.cents - paidRead.cents : 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (amountRead && !amountRead.ok) return setError(`Valor do mês: ${amountRead.error}`)
    if (paidRead && !paidRead.ok) return setError(`Valor pago: ${paidRead.error}`)
    const amountCents = amountRead ? amountRead.cents : null
    const paidCents = paidRead ? paidRead.cents : 0
    if (paidCents > 0 && amountCents === null) return setError('Informe o valor do mês antes do pagamento.')
    if (paidCents > 0 && !paidOn) return setError('Informe a data do pagamento.')
    setBusy(true)
    setError('')
    try {
      await api.updateEntry(entry.id, {
        amountCents,
        amountEdited: entry.amountEdited || amountCents !== entry.amountCents,
        paidCents,
        paidOn: paidCents > 0 ? paidOn : null,
        note: note.trim() || null,
      })
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Dialog title={name} onClose={onClose}>
      <p className="mb-4 text-sm text-muted">{monthLabel(entry.month)} · vence em {dateLabel(entry.dueDate)}</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Valor do mês" inputMode="decimal" placeholder="Ex.: 1.234,56" value={amount} onChange={(e) => setAmount(e.target.value)} hint={understood(amount) ?? 'Use 0 se não houver cobrança neste mês.'} />
        <Field label="Valor já pago" inputMode="decimal" placeholder="0,00" value={paid} onChange={(e) => setPaid(e.target.value)} hint={missing > 0 ? `${understood(paid)} · faltam ${formatCents(missing)}` : understood(paid)} />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!amountRead?.ok || amountRead.cents === 0} onClick={() => setPaid(amount)}>Paguei tudo</Button>
          {paid && <Button variant="secondary" onClick={() => setPaid('')}>Desfazer pagamento</Button>}
        </div>
        {paid && <Field label="Data do pagamento" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />}
        <Field label="Observação" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy} className="w-full">Salvar</Button>
      </form>
    </Dialog>
  )
}
