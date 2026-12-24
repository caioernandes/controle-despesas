import { expect, test } from 'vitest'
import { addDays, addMonths, daysUntil, monthsOfYear } from './month'
import { currentSlot, firstMonthFor, incomePartOf, partOf, payDate, slotPayDate, slotSpan } from './parts'

test('dia 20 no fim de semana cai na sexta-feira', () => {
  expect(payDate('2027-03-01', 20)).toBe('2027-03-19') // sábado
  expect(payDate('2027-06-01', 20)).toBe('2027-06-18') // domingo
  expect(payDate('2027-04-01', 20)).toBe('2027-04-20')
})

test('último dia útil do mês', () => {
  expect(payDate('2026-12-01', null)).toBe('2026-12-31')
  expect(payDate('2027-01-01', null)).toBe('2027-01-29')
  expect(payDate('2027-02-01', null)).toBe('2027-02-26')
  expect(payDate('2027-03-01', null)).toBe('2027-03-31')
})

test('dia 1º no fim de semana cai no mês anterior, mas conta no próprio mês', () => {
  expect(payDate('2027-08-01', 1)).toBe('2027-07-30')
  expect(incomePartOf('2027-08-01', 1)).toEqual({ month: '2027-08-01', part: 1 })
})

test.each([
  [1, '2027-03-01', 1], [19, '2027-03-01', 1], [20, '2027-03-01', 2], [27, '2027-03-01', 2],
  [28, '2027-04-01', 1], [31, '2027-04-01', 1],
])('vencimento no dia %i', (day, month, part) => {
  expect(partOf('2027-03-01', day)).toEqual({ month, part })
})

test('dezembro passa para janeiro', () => {
  expect(partOf('2026-12-01', 30)).toEqual({ month: '2027-01-01', part: 1 })
  expect(incomePartOf('2026-12-01', null)).toEqual({ month: '2027-01-01', part: 1 })
  expect(incomePartOf('2027-01-01', 20)).toEqual({ month: '2027-01-01', part: 2 })
})

test('a parte pode ser escolhida à mão', () => {
  expect(partOf('2027-03-01', 30, 'second')).toEqual({ month: '2027-03-01', part: 2 })
  expect(partOf('2027-03-01', 15, 'next')).toEqual({ month: '2027-04-01', part: 1 })
  expect(partOf('2027-03-01', 25, 'first')).toEqual({ month: '2027-03-01', part: 1 })
})

test('cada parte sabe quando o dinheiro cai e o que paga', () => {
  expect(slotPayDate({ month: '2027-04-01', part: 1 })).toBe('2027-03-31')
  expect(slotPayDate({ month: '2027-04-01', part: 2 })).toBe('2027-04-20')
  expect(slotSpan({ month: '2027-01-01', part: 1 })).toEqual(['2026-12-28', '2027-01-19'])
  expect(slotSpan({ month: '2027-01-01', part: 2 })).toEqual(['2027-01-20', '2027-01-27'])
})

test('os períodos cobrem o ano inteiro, sem buraco nem repetição', () => {
  const spans = monthsOfYear(2028).flatMap((month) => ([1, 2] as const).map((part) => slotSpan({ month, part })))
  spans.slice(1).forEach(([from], i) => expect(from).toBe(addDays(spans[i]![1], 1)))
})

test('o app abre no mês do salário em uso', () => {
  expect(currentSlot('2027-03-18')).toEqual({ month: '2027-03-01', part: 1 })
  expect(currentSlot('2027-03-19')).toEqual({ month: '2027-03-01', part: 2 })
  expect(currentSlot('2027-03-30')).toEqual({ month: '2027-03-01', part: 2 })
  expect(currentSlot('2027-03-31')).toEqual({ month: addMonths('2027-03-01', 1), part: 1 })
  expect(currentSlot('2026-12-31')).toEqual({ month: '2027-01-01', part: 1 })
})

test('conta os dias até uma data', () => {
  expect(daysUntil('2027-03-01', '2027-02-27')).toBe(2)
  expect(daysUntil('2027-01-01', '2027-01-01')).toBe(0)
  expect(daysUntil('2026-12-31', '2027-01-02')).toBe(-2)
})

test('janeiro nasce completo: contas de 28 a 31 começam em dezembro', () => {
  expect(firstMonthFor('2027-01-01', 30)).toBe('2026-12-01')
  expect(firstMonthFor('2027-01-01', 10)).toBe('2027-01-01')
  expect(firstMonthFor('2027-01-01', 30, 'second')).toBe('2027-01-01')
})
