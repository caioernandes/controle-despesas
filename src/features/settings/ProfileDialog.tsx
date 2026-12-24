import { useState } from 'react'
import { useHomeData } from '../../app/HomeData'
import { api } from '../../data/api'
import { MAX_NAME, readName } from '../../domain/account'
import { ErrorText, Field, FormDialog } from '../../ui/ui'
import { useAction } from '../../ui/useAction'

export function ProfileDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const { data, reload } = useHomeData()
  const [text, setText] = useState(name)
  const [invalid, setInvalid] = useState('')
  const { busy, error, run } = useAction(() => { onClose(); reload() })
  function submit() {
    const read = readName(text)
    if (!read.ok) return setInvalid(read.error)
    setInvalid('')
    run(() => api.saveMyName(read.name))
  }
  return (
    <FormDialog title="Meu perfil" onClose={onClose} onSubmit={submit} busy={busy}>
      <Field label="Seu nome" autoComplete="given-name" maxLength={MAX_NAME} value={text} onChange={(e) => setText(e.target.value)} error={invalid} hint="É como você aparece no app, inclusive em quem pagou e quem recebeu." />
      <div><p className="text-sm font-semibold">E-mail da conta</p><p className="muted break-all">{data.email}</p></div>
      <ErrorText>{error}</ErrorText>
    </FormDialog>
  )
}
