/** Mês no formato 'YYYY-MM-01'. Textos ISO comparam na ordem certa e não sofrem com fuso horário. */
export type Month = string
/** Data no formato 'YYYY-MM-DD'. */
export type IsoDate = string

function parts(month: Month): [year: number, month: number] {
  return [Number(month.slice(0, 4)), Number(month.slice(5, 7))]
}

export function makeMonth(year: number, month: number): Month {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`
}

export function addMonths(month: Month, count: number): Month {
  const [y, m] = parts(month)
  const index = y * 12 + (m - 1) + count
  return makeMonth(Math.floor(index / 12), (index % 12) + 1)
}

/** Quantos meses vão de `from` até `to` (0 se for o mesmo). */
export function monthsBetween(from: Month, to: Month): number {
  const [fy, fm] = parts(from)
  const [ty, tm] = parts(to)
  return (ty - fy) * 12 + (tm - fm)
}

export function monthsOfYear(year: number): Month[] {
  return Array.from({ length: 12 }, (_, i) => makeMonth(year, i + 1))
}

export function semesterOf(month: Month): 1 | 2 {
  return parts(month)[1] <= 6 ? 1 : 2
}

/** Vencimento no mês; dia que não existe vira o último dia do mês. */
export function dueDate(month: Month, dueDay: number): IsoDate {
  const [y, m] = parts(month)
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${month.slice(0, 8)}${String(Math.min(dueDay, lastDay)).padStart(2, '0')}`
}

/** Data de hoje no fuso do aparelho. */
export function toIsoDate(date: Date): IsoDate {
  return makeMonth(date.getFullYear(), date.getMonth() + 1).slice(0, 8) + String(date.getDate()).padStart(2, '0')
}

export function monthOf(date: IsoDate): Month {
  return `${date.slice(0, 7)}-01`
}

const DAY = 86_400_000
const utc = (date: IsoDate) => Date.parse(`${date}T00:00:00Z`)

export function addDays(date: IsoDate, count: number): IsoDate {
  return new Date(utc(date) + count * DAY).toISOString().slice(0, 10)
}

/** Dias de hoje até a data: negativo se já passou. */
export function daysUntil(date: IsoDate, today: IsoDate): number {
  return Math.round((utc(date) - utc(today)) / DAY)
}

/** Sábado e domingo voltam para a sexta-feira. Feriados não são considerados (spec 002, D9). */
export function previousWeekday(date: IsoDate): IsoDate {
  const weekday = new Date(utc(date)).getUTCDay()
  return addDays(date, weekday === 6 ? -1 : weekday === 0 ? -2 : 0)
}
