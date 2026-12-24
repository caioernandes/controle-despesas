import { useState } from 'react'
import { Button, ErrorText, Field } from './ui'

/** Encerrar ou excluir um cadastro, com a confirmação explicada na própria janela. */
export function EndOrDelete({ name, thing, startMonth, defaultMonth, lastMonth, busy, error, onEnd, onDelete, onToggle }: {
  name: string
  thing: 'despesa' | 'renda'
  /** Meses no formato 'YYYY-MM'. */
  startMonth: string
  defaultMonth: string
  lastMonth: string | null
  busy: boolean
  error: string
  onEnd: (month: string) => void
  onDelete: () => void
  onToggle: (open: boolean) => void
}) {
  const [panel, setPanel] = useState<'end' | 'delete' | null>(null)
  const [month, setMonth] = useState(defaultMonth)
  const [invalid, setInvalid] = useState('')
  const toggle = (next: 'end' | 'delete') => { const open = panel === next ? null : next; setPanel(open); setInvalid(''); onToggle(open !== null) }
  function end() {
    if (month < startMonth) return setInvalid('O último mês não pode ser antes do primeiro.')
    if (lastMonth && month > lastMonth) return setInvalid(`Esta ${thing} já termina antes disso.`)
    setInvalid('')
    onEnd(month)
  }
  return (
    <div className="grid gap-3 border-t border-line pt-4">
      <div className="flex gap-2">
        <Button variant="line" className="flex-1" aria-expanded={panel === 'end'} onClick={() => toggle('end')}>Encerrar</Button>
        <Button variant="danger" className="flex-1" aria-expanded={panel === 'delete'} onClick={() => toggle('delete')}>Excluir</Button>
      </div>
      {panel === 'end' && (
        <>
          <Field label={`Último mês com esta ${thing}`} type="month" value={month} onChange={(e) => setMonth(e.target.value)} error={invalid} hint="Os meses seguintes saem da lista, com os valores já informados neles. O histórico até aqui fica." />
          <ErrorText>{error}</ErrorText>
          <Button disabled={busy || !month} onClick={end}>Confirmar encerramento</Button>
        </>
      )}
      {panel === 'delete' && (
        <>
          <p className="text-sm">Exclui “{name}” de todos os meses, sem volta. Só é possível se não houver nenhum {thing === 'despesa' ? 'pagamento' : 'recebimento'}.</p>
          <ErrorText>{error}</ErrorText>
          <Button variant="danger" disabled={busy} onClick={onDelete}>Excluir definitivamente</Button>
        </>
      )}
    </div>
  )
}
