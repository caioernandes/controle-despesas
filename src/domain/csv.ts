import type { Month } from './month'

export interface CsvRow {
  direction: 'Entrada' | 'Saída'
  /** Mês em que conta. */
  month: Month
  name: string
  kind: string
  owner: string
  /** Vencimento da despesa ou data prevista da renda. */
  date: string
  amountCents: number | null
  /** Pago ou recebido. */
  settledCents: number
  settledOn: string | null
  status: string
  settledBy: string | null
  note: string | null
}

const money = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')
const date = (iso: string) => iso.split('-').reverse().join('/')

/** Texto que começa com =, +, - ou @ viraria fórmula na planilha; o apóstrofo impede isso. */
function cell(text: string): string {
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** CSV brasileiro: ponto e vírgula, vírgula decimal e BOM para manter os acentos. */
export function toCsv(rows: readonly CsvRow[]): string {
  const header = [
    'Mês', 'Entrada ou saída', 'Nome', 'Tipo', 'De quem é', 'Vencimento ou previsão', 'Valor', 'Pago ou recebido', 'Data', 'Situação', 'Quem registrou', 'Observação',
  ]
  const lines = rows.map((r) => [
    `${r.month.slice(5, 7)}/${r.month.slice(0, 4)}`, r.direction, cell(r.name), cell(r.kind), cell(r.owner), date(r.date),
    r.amountCents === null ? '' : money(r.amountCents), money(r.settledCents),
    r.settledOn ? date(r.settledOn) : '', cell(r.status), cell(r.settledBy ?? ''), cell(r.note ?? ''),
  ])
  return '\ufeff' + [header, ...lines].map((line) => line.join(';')).join('\r\n') + '\r\n'
}
