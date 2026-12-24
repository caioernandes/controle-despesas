import { useEffect, useState } from 'react'
import { api } from '../../data/api'
import { errorMessage } from '../../data/errors'
import { inviteLink } from '../../domain/account'
import { Button, ErrorText, Field } from '../../ui/ui'

/** Convite para outra pessoa entrar na mesma casa. O link só aparece na hora em que é criado. */
export function Invite() {
  const [until, setUntil] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { api.inviteUntil().then(setUntil, () => setUntil(null)) }, [])

  async function change(action: () => Promise<string | null>) {
    setBusy(true)
    setError('')
    setCopied(false)
    try {
      setCode(await action())
      setUntil(await api.inviteUntil())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const link = code && inviteLink(window.location.origin, code)
  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setError('Não foi possível copiar. Selecione o link e copie à mão.')
    }
  }
  const date = until && new Date(until).toLocaleDateString('pt-BR')
  return (
    <div className="grid gap-3 border-t border-line p-4">
      <div>
        <h2 className="text-[15px]">Convidar pessoa</h2>
        <p className="sm muted">
          {link ? `Envie este link só para quem vai usar. Serve para uma pessoa e vale até ${date}. Ele não aparece de novo depois que você sair desta tela.`
            : until ? `Há um convite em aberto, que vale até ${date}. Se perdeu o link, crie outro: o anterior deixa de valer.`
              : 'Cria um link para a pessoa fazer a própria conta. Ela vai ver e alterar os mesmos dados.'}
        </p>
      </div>
      {link && <Field label="Link do convite" readOnly value={link} onFocus={(e) => e.target.select()} />}
      <div className="flex flex-wrap gap-2">
        {link && <Button onClick={() => void copy()}>{copied ? 'Link copiado' : 'Copiar link'}</Button>}
        {!link && <Button variant="line" disabled={busy} onClick={() => void change(() => api.createInvite())}>{until ? 'Criar outro convite' : 'Criar convite'}</Button>}
        {until && <Button variant="danger" disabled={busy} onClick={() => void change(async () => { await api.cancelInvite(); return null })}>Cancelar convite</Button>}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
