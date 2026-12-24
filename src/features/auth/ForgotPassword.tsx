import { useState, type FormEvent } from 'react'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { Button, ErrorText, Field } from '../../ui/ui'
import { Shell } from './Shell'

export function ForgotPassword({ expired, onBack }: { expired: boolean; onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
      // Esse erro só acontece quando a conta existe: a resposta precisa ser a mesma nos dois casos.
      if (result.error && !/not authorized/i.test(result.error.message)) throw result.error
      setSent(true)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell title="Esqueci a senha" onBack={onBack}>
      {sent ? (
        <p role="status">Se houver uma conta com esse e-mail, o link para criar a nova senha chega em alguns minutos. Confira também a caixa de spam. Se não chegar, fale com quem cuida do app.</p>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          {expired
            ? <p role="alert" className="rounded-lg bg-warn-bg px-3 py-2 text-sm font-medium text-warn">O link do e-mail venceu ou já foi usado. Peça outro abaixo e abra o mais recente.</p>
            : <p className="text-sm text-muted">Informe o e-mail da sua conta para receber um link e criar uma nova senha.</p>}
          <Field label="E-mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy} className="w-full">Enviar link</Button>
        </form>
      )}
    </Shell>
  )
}
