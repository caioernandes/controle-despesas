import { expect, test } from 'vitest'
import { addMonths, dueDate, monthOf, monthsBetween, monthsOfYear, semesterOf, toIsoDate } from './month'

test('soma meses atravessando o ano', () => {
  expect(addMonths('2027-12-01', 1)).toBe('2028-01-01')
  expect(addMonths('2027-01-01', -1)).toBe('2026-12-01')
  expect(addMonths('2027-03-01', 24)).toBe('2029-03-01')
})

test('conta meses entre dois meses', () => {
  expect(monthsBetween('2027-01-01', '2027-01-01')).toBe(0)
  expect(monthsBetween('2027-11-01', '2028-02-01')).toBe(3)
  expect(monthsBetween('2027-02-01', '2027-01-01')).toBe(-1)
})

test('vencimento em mês curto cai no último dia', () => {
  expect(dueDate('2027-02-01', 31)).toBe('2027-02-28')
  expect(dueDate('2028-02-01', 30)).toBe('2028-02-29')
  expect(dueDate('2027-04-01', 31)).toBe('2027-04-30')
  expect(dueDate('2027-01-01', 5)).toBe('2027-01-05')
})

test('dezembro entra no segundo semestre', () => {
  expect(monthsOfYear(2027)).toHaveLength(12)
  expect(semesterOf('2027-06-01')).toBe(1)
  expect(semesterOf('2027-07-01')).toBe(2)
  expect(semesterOf('2027-12-01')).toBe(2)
})

test('data local, sem virar o dia por causa do fuso', () => {
  expect(toIsoDate(new Date(2027, 0, 31, 23, 59))).toBe('2027-01-31')
  expect(monthOf('2027-01-31')).toBe('2027-01-01')
})
