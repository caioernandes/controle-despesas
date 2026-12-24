export const MIN_PASSWORD = 10
export const MAX_NAME = 40

export type NameResult = { ok: true; name: string } | { ok: false; error: string }
export function readName(text: string): NameResult {
  const name = text.trim()
  if (!name) return { ok: false, error: 'Informe o seu nome.' }
  if (name.length > MAX_NAME) return { ok: false, error: `Use até ${MAX_NAME} letras.` }
  return { ok: true, name }
}

export interface PasswordErrors { password?: string; again?: string }
/** Vazio quando a senha nova pode ser usada. */
export function checkNewPassword(password: string, again: string): PasswordErrors {
  if (password.length < MIN_PASSWORD) return { password: `Use pelo menos ${MIN_PASSWORD} caracteres.` }
  if (password !== again) return { again: 'As duas senhas não são iguais.' }
  return {}
}

/** Código no formato XXXX-XXXX-XXXX, aceitando espaços, traços e minúsculas; null se não for um código. */
export function readInviteCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '')
  return /^[0-9A-F]{12}$/.test(code) ? `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}` : null
}
export const inviteLink = (origin: string, code: string) => `${origin}/#convite/${code}`

export interface StartLink { invite: string | null; expired: boolean }
/** O que o link aberto pede: usar um convite, ou avisar que o link do e-mail não vale mais. */
export function readStartLink(hash: string): StartLink {
  const text = hash.replace(/^#/, '')
  if (text.startsWith('convite/')) return { invite: readInviteCode(text.slice(8)) ?? '', expired: false }
  return { invite: null, expired: new URLSearchParams(text).has('error_code') }
}
