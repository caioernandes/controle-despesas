const KNOWN: [RegExp, string][] = [
  [/failed to fetch|networkerror|load failed|network request/i, 'Sem conexão com a internet. Nada foi salvo; tente de novo quando voltar.'],
  [/current.?password/i, 'A senha atual não confere.'],
  [/already registered|already been registered/i, 'Já existe uma conta com esse e-mail. Volte e entre, ou use “Esqueci a senha”.'],
  [/database error saving new user/i, 'O convite acabou de ser usado por outra conta. Peça outro a quem convidou você.'],
  [/signups? not allowed|signups? (is|are) disabled/i, 'O cadastro está fechado no momento. Fale com quem convidou você.'],
  [/validate email|invalid format|email address .* is invalid/i, 'Confira o e-mail: ele não parece completo.'],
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
  return /^(Há|Despesa|Renda|Mês|Intervalo|Este|Esta|Outra|Informe) .*\.$/.test(text) ? text : `Não foi possível concluir. Detalhe: ${text}`
}
