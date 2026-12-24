const KNOWN: [RegExp, string][] = [
  [/failed to fetch|networkerror|load failed|network request/i, 'Sem conexão com a internet. Nada foi salvo; tente de novo quando voltar.'],
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Confirme seu e-mail antes de entrar.'],
  [/rate limit|too many|security purposes/i, 'Muitas tentativas. Espere um pouco e tente de novo.'],
  [/password should|weak.?password|different from the old/i, 'Escolha outra senha: ela precisa ser nova e mais forte.'],
  [/jwt|not authenticated/i, 'Sua sessão terminou. Entre de novo.'],
]

export function errorMessage(error: unknown): string {
  const text = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
  const known = KNOWN.find(([pattern]) => pattern.test(text))
  if (known) return known[1]
  // As mensagens das nossas regras no banco já vêm em português e terminam em ponto.
  return /^(Há|Esta|Despesa|Renda|Mês|Intervalo|Este|Outra) .*\.$/.test(text) ? text : `Não foi possível concluir. Detalhe: ${text}`
}
