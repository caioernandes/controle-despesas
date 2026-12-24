import { useState, type FormEvent } from 'react'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { checkNewPassword, MIN_PASSWORD, type PasswordErrors } from '../../domain/account'
import { Button, ErrorText, PasswordField } from '../../ui/ui'
import { Shell } from './Shell'

/** Aberta pelo link do e-mail. */
export function NewPassword({ email, onDone }: { email: string; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<PasswordErrors & { form?: string }>({})
  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkNewPassword(password, again)
    setErrors(found)
    if (found.password || found.again) return
    setBusy(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      // Quem recuperou a senha pode ter perdido um aparelho: os outros saem da conta.
      await supabase.auth.signOut({ scope: 'others' })
      onDone()
    } catch (e) {
      setErrors({ form: errorMessage(e) })
      setBusy(false)
    }
  }
  return (
    <Shell title="Criar nova senha">
      <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
        <p className="text-sm text-muted">Conta {email}</p>
        <input type="text" autoComplete="username" value={email} readOnly hidden />
        <PasswordField label="Nova senha" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint={`Pelo menos ${MIN_PASSWORD} caracteres.`} />
        <PasswordField label="Repita a nova senha" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} error={errors.again} />
        <ErrorText>{errors.form}</ErrorText>
        <Button type="submit" disabled={busy} className="w-full">Salvar senha</Button>
      </form>
    </Shell>
  )
}
