import { useState, type FormEvent } from 'react'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { checkNewPassword, MAX_NAME, MIN_PASSWORD, readInviteCode, readName } from '../../domain/account'
import { Button, ErrorText, Field, PasswordField } from '../../ui/ui'
import { Shell } from './Shell'

interface Errors { code?: string; name?: string; email?: string; password?: string; again?: string; form?: string }

/** `invite`: código do link; vazio se o link veio incompleto; null se a pessoa chegou sem link. */
export function SignUp({ invite, onBack }: { invite: string | null; onBack: () => void }) {
  const [code, setCode] = useState(invite ?? '')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [errors, setErrors] = useState<Errors>(invite === '' ? { code: 'O link veio incompleto. Digite o código ou peça outro convite.' } : {})
  const [askCode, setAskCode] = useState(!invite)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const inviteCode = readInviteCode(code)
    const who = readName(name)
    const found: Errors = {
      ...(!inviteCode && { code: 'O código tem 12 letras e números, como 1A2B-3C4D-5E6F.' }),
      ...(!who.ok && { name: who.error }),
      ...(!/^\S+@\S+\.\S+$/.test(email.trim()) && { email: 'Confira o e-mail: ele não parece completo.' }),
      ...checkNewPassword(password, again),
    }
    setErrors(found)
    if (!who.ok || !inviteCode || Object.keys(found).length > 0) return
    setBusy(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password, options: { data: { name: who.name, invite_code: inviteCode }, emailRedirectTo: window.location.origin },
      })
      if (error) throw error
      // Com a sessão criada, a AuthGate abre o app sozinha.
      if (!data.session) setConfirm(true)
    } catch (e) {
      const message = errorMessage(e)
      const refused = /^(Este|O) convite/.test(message)
      // Com o convite recusado, o campo aparece para digitar outro código.
      if (refused) setAskCode(true)
      setErrors(refused ? { code: message } : { form: message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell title="Criar conta" onBack={onBack}>
      {confirm ? <p role="status">Conta criada. Abra o link que enviamos para {email.trim()} e depois entre no app.</p> : (
        <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
          {!askCode
            ? <p className="text-sm text-muted">Este convite é para o controle de despesas da família. Todos veem e alteram os mesmos dados.</p>
            : <Field label="Código do convite" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} error={errors.code} hint="Quem já usa o app cria o convite em Ajustes." />}
          <Field label="Seu nome" autoComplete="given-name" maxLength={MAX_NAME} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} hint="É como você aparece no app." />
          <Field label="E-mail" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} hint="Confira bem: é por ele que se recupera a senha." />
          <PasswordField label="Senha" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint={`Pelo menos ${MIN_PASSWORD} caracteres.`} />
          <PasswordField label="Repita a senha" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} error={errors.again} />
          <ErrorText>{errors.form}</ErrorText>
          <Button type="submit" disabled={busy} className="w-full">Criar conta</Button>
        </form>
      )}
    </Shell>
  )
}
