export type ParseResult = { ok: true; cents: number } | { ok: false; error: string }

const PLAIN = /^\d+(,\d{1,2})?$/
const GROUPED = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/
/** Limite de sanidade: R$ 9.999.999,99. */
const MAX_CENTS = 999_999_999

/** Lê um valor em formato brasileiro. O que for ambíguo é recusado, nunca adivinhado. */
export function parseCents(text: string): ParseResult {
  const clean = text.replace(/^\s*R\$/i, '').trim()
  if (clean === '') return { ok: false, error: 'Informe um valor.' }
  if (clean.startsWith('-')) return { ok: false, error: 'O valor não pode ser negativo.' }
  if (!PLAIN.test(clean) && !GROUPED.test(clean)) {
    return { ok: false, error: 'Não entendi esse valor. Escreva como 1.234,56.' }
  }
  const [whole = '0', fraction = ''] = clean.replace(/\./g, '').split(',')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (cents > MAX_CENTS) return { ok: false, error: 'O valor é alto demais. Confira os números.' }
  return { ok: true, cents }
}
