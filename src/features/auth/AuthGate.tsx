import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { isDemo } from '../../data/api'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { Button, ErrorText, Field } from '../../ui/ui'

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-6">
      <p className="text-sm text-muted">Controle de Despesas</p>
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  )
}

function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [forgot, setForgot] = useState(false)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = forgot
        ? await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error) throw result.error
      if (forgot) setSent(true)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const toggle = () => { setForgot(!forgot); setSent(false); setError('') }
  return (
    <Shell title={forgot ? 'Redefinir senha' : 'Entrar'}>
      {sent ? (
        <p role="status">Se houver uma conta com esse e-mail, o link para criar uma nova senha chegará em instantes.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {!forgot && <Field label="Senha" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy} className="w-full">{forgot ? 'Enviar link' : 'Entrar'}</Button>
        </form>
      )}
      <button type="button" onClick={toggle} className="mt-4 min-h-11 text-accent underline">{forgot ? 'Voltar para entrar' : 'Esqueci a senha'}</button>
    </Shell>
  )
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (result.error) setError(errorMessage(result.error))
    else onDone()
  }
  return (
    <Shell title="Criar nova senha">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nova senha" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} hint="Pelo menos 10 caracteres." />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy} className="w-full">Salvar senha</Button>
      </form>
    </Shell>
  )
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>()
  const [recovering, setRecovering] = useState(false)
  useEffect(() => {
    if (isDemo) return
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (isDemo) return children
  if (session === undefined) return <p role="status" className="p-10 text-center text-muted">Carregando…</p>
  if (!session) return <SignIn />
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />
  return children
}
