import { expect, test } from 'vitest'
import { isOverdue, remainingCents, statusOf } from './status'

const entry = (amountCents: number | null, paidCents = 0) => ({ amountCents, paidCents, dueDate: '2027-01-20' })

test.each([
  [null, 0, 'no-amount'],
  [0, 0, 'no-charge'],
  [10000, 0, 'pending'],
  [10000, 1, 'partial'],
  [10000, 9999, 'partial'],
  [10000, 10000, 'paid'],
  [10000, 10500, 'paid'],
] as const)('valor %s e pago %s é %s', (amount, paid, status) => {
  expect(statusOf(entry(amount, paid))).toBe(status)
})

test('vencida só depois do dia do vencimento', () => {
  expect(isOverdue(entry(100), '2027-01-20')).toBe(false)
  expect(isOverdue(entry(100), '2027-01-21')).toBe(true)
  expect(isOverdue(entry(100, 50), '2027-01-21')).toBe(true)
  expect(isOverdue(entry(null), '2027-01-21')).toBe(true)
  expect(isOverdue(entry(100, 100), '2027-01-21')).toBe(false)
  expect(isOverdue(entry(0), '2027-01-21')).toBe(false)
})

test('quanto falta nunca é negativo', () => {
  expect(remainingCents(entry(100, 30))).toBe(70)
  expect(remainingCents(entry(100, 130))).toBe(0)
  expect(remainingCents(entry(null))).toBe(0)
})
