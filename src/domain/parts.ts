import { addMonths, dueDate, monthOf, previousWeekday, type IsoDate, type Month } from './month'

/** As duas partes de um mês (spec 002, US11): 1 = salário do último dia útil do mês anterior; 2 = salário do dia 20. */
export type Part = 1 | 2
/** Mês e parte em que uma conta ou renda conta. */
export interface Slot { month: Month; part: Part }

/** Escolha manual da parte, em relação ao mês do vencimento. */
export const PAY_PARTS = ['first', 'second', 'next'] as const
export type PayPart = (typeof PAY_PARTS)[number]

const SECOND_FROM = 20
const NEXT_FROM = 28

/** Dia em que a renda cai. `payDay` nulo = último dia útil do mês. */
export function payDate(month: Month, payDay: number | null): IsoDate {
  return previousWeekday(dueDate(month, payDay ?? 31))
}

function automatic(day: number): PayPart {
  if (day >= NEXT_FROM) return 'next'
  return day >= SECOND_FROM ? 'second' : 'first'
}

/** Vale o dia cadastrado: adiantar o salário não muda a parte. */
export function partOf(month: Month, day: number, choice: PayPart | null = null): Slot {
  const part = choice ?? automatic(day)
  if (part === 'next') return { month: addMonths(month, 1), part: 1 }
  return { month, part: part === 'first' ? 1 : 2 }
}

export function incomePartOf(month: Month, payDay: number | null): Slot {
  return partOf(month, payDay ?? 31)
}

export function slotPayDate(slot: Slot): IsoDate {
  return slot.part === 1 ? payDate(addMonths(slot.month, -1), null) : payDate(slot.month, SECOND_FROM)
}

/** Vencimentos que a parte paga por padrão. */
export function slotSpan(slot: Slot): [from: IsoDate, to: IsoDate] {
  return slot.part === 1
    ? [dueDate(addMonths(slot.month, -1), NEXT_FROM), dueDate(slot.month, SECOND_FROM - 1)]
    : [dueDate(slot.month, SECOND_FROM), dueDate(slot.month, NEXT_FROM - 1)]
}

/** Primeiro mês de vencimento de uma conta (ou de queda de uma renda) que conta em `month`. */
export function firstMonthFor(month: Month, day: number, choice: PayPart | null = null): Month {
  return partOf(month, day, choice).month > month ? addMonths(month, -1) : month
}

/** Parte do salário em uso hoje; define em que mês o app abre. */
export function currentSlot(today: IsoDate): Slot {
  const month = monthOf(today)
  if (today >= payDate(month, null)) return { month: addMonths(month, 1), part: 1 }
  return { month, part: today >= payDate(month, SECOND_FROM) ? 2 : 1 }
}
