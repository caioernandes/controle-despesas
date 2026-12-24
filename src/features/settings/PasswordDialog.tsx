import { useState } from 'react'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { checkNewPassword, MIN_PASSWORD, type PasswordErrors } from '../../domain/account'
import { ErrorText, FormDialog, PasswordField } from '../../ui/ui'

export function PasswordDialog({ email, onClose }: { email: string; onClose: (message?: string) => void }) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<PasswordErrors & { current?: string; form?: string }>({})
  async function submit() {
    const found = { ...(!current && { current: 'Informe a senha atual.' }), ...checkNewPassword(password, again) }
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setBusy(true)
    try {
      const { error } = await supabase.auth.updateUser({ password, current_password: current })
      if (error) throw error
      const others = await supabase.auth.signOut({ scope: 'others' })
      onClose(others.error ? 'Senha alterada, mas não foi possível sair dos outros aparelhos.' : 'Senha alterada. Os outros aparelhos saíram da conta.')
    } catch (e) {
      const message = errorMessage(e)
      setErrors(message.startsWith('A senha atual') ? { current: message } : { form: message })
      setBusy(false)
    }
  }
  return (
    <FormDialog title="Alterar senha" submitLabel="Alterar senha" busy={busy} onClose={() => onClose()} onSubmit={() => void submit()}>
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <PasswordField label="Senha atual" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} hint="Se não lembrar, saia e use “Esqueci a senha”." />
      <PasswordField label="Nova senha" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint={`Pelo menos ${MIN_PASSWORD} caracteres. Vale só para a sua conta.`} />
      <PasswordField label="Repita a nova senha" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} error={errors.again} />
      <ErrorText>{errors.form}</ErrorText>
    </FormDialog>
  )
}
