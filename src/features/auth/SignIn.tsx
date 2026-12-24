import { useState, type FormEvent } from 'react'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { Button, ErrorText, Field, PasswordField } from '../../ui/ui'
import { Shell } from './Shell'

export function SignIn({ onForgot, onSignUp }: { onForgot: () => void; onSignUp: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error) throw result.error
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell title="Entrar">
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field label="E-mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField label="Senha" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy} className="w-full">Entrar</Button>
      </form>
      <div className="mt-3 flex flex-wrap justify-between gap-x-4">
        <button type="button" onClick={onForgot} className="link min-h-11">Esqueci a senha</button>
        <button type="button" onClick={onSignUp} className="link min-h-11">Criar conta</button>
      </div>
    </Shell>
  )
}
