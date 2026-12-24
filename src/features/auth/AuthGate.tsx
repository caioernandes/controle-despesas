import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { isDemo } from '../../data/api'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { Logo } from '../../ui/marks'
import { Button, ErrorText, Field } from '../../ui/ui'

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh content-center justify-items-center gap-6 p-5">
      <div className="brand text-lg"><Logo size={36} /><span>Controle de Despesas</span></div>
      <div className="panel w-full max-w-sm p-6">
        <h1 className="mb-5 text-2xl font-bold tracking-tight">{title}</h1>
        {children}
      </div>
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
        <p role="status">Se o envio estiver liberado para esse e-mail, o link para criar uma nova senha chega em instantes. Se não chegar, peça a quem cuida do app para definir uma senha provisória.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {!forgot && <Field label="Senha" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy} className="w-full">{forgot ? 'Enviar link' : 'Entrar'}</Button>
        </form>
      )}
      <button type="button" onClick={toggle} className="link mt-3 min-h-11">{forgot ? 'Voltar para entrar' : 'Esqueci a senha'}</button>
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
  if (session === undefined) return <p role="status" className="grid min-h-dvh place-items-center text-muted">Carregando…</p>
  if (!session) return <SignIn />
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />
  return children
}
