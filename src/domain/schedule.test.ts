import { expect, test } from 'vitest'
import { installmentIn, isActiveIn, lastInstallmentMonth, progress } from './schedule'

test('despesa existe do primeiro ao último mês, inclusive', () => {
  const school = { firstMonth: '2027-01-01', lastMonth: '2027-12-01' }
  expect(isActiveIn(school, '2026-12-01')).toBe(false)
  expect(isActiveIn(school, '2027-01-01')).toBe(true)
  expect(isActiveIn(school, '2027-12-01')).toBe(true)
  expect(isActiveIn(school, '2028-01-01')).toBe(false)
  expect(isActiveIn({ firstMonth: '2027-01-01', lastMonth: null }, '2040-01-01')).toBe(true)
})

test('financiamento que começa na parcela 15 de 48', () => {
  const car = { firstMonth: '2027-01-01', total: 48, first: 15 }
  expect(installmentIn(car, '2026-12-01')).toBeNull()
  expect(installmentIn(car, '2027-01-01')).toBe(15)
  expect(installmentIn(car, '2028-01-01')).toBe(27)
  expect(lastInstallmentMonth(car)).toBe('2029-10-01')
  expect(installmentIn(car, '2029-10-01')).toBe(48)
  expect(installmentIn(car, '2029-11-01')).toBeNull()
})

test('última parcela no primeiro mês', () => {
  expect(lastInstallmentMonth({ firstMonth: '2027-01-01', total: 10, first: 10 })).toBe('2027-01-01')
})

test('pagas e restantes', () => {
  expect(progress(12, 5)).toEqual({ paid: 5, left: 7 })
})
