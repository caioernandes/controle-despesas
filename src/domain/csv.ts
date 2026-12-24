import type { Month } from './month'

export interface CsvRow {
  month: Month
  name: string
  kind: string
  dueDate: string
  amountCents: number | null
  paidCents: number
  paidOn: string | null
  status: string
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
  const header = ['Mês', 'Despesa', 'Tipo', 'Vencimento', 'Valor', 'Pago', 'Data do pagamento', 'Situação', 'Observação']
  const lines = rows.map((r) => [
    `${r.month.slice(5, 7)}/${r.month.slice(0, 4)}`, cell(r.name), cell(r.kind), date(r.dueDate),
    r.amountCents === null ? '' : money(r.amountCents), money(r.paidCents),
    r.paidOn ? date(r.paidOn) : '', cell(r.status), cell(r.note ?? ''),
  ])
  return '\ufeff' + [header, ...lines].map((line) => line.join(';')).join('\r\n') + '\r\n'
}
