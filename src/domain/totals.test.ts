import { expect, test } from 'vitest'
import { monthsOfYear } from './month'
import { sumEntries, yearTotals } from './totals'

const entry = (amountCents: number | null, paidCents = 0) => ({ amountCents, paidCents, dueDate: '2027-01-20' })

test('resumo do mês', () => {
  expect(sumEntries([entry(10000, 10000), entry(5000, 2000), entry(3000), entry(null), entry(0)])).toEqual({
    totalCents: 18000,
    paidCents: 12000,
    remainingCents: 6000,
    withoutAmount: 1,
  })
})

test('pagar a mais em uma conta não esconde o que falta em outra', () => {
  expect(sumEntries([entry(1000, 1500), entry(2000)]).remainingCents).toBe(2000)
})

test('mês vazio soma zero', () => {
  expect(sumEntries([])).toEqual({ totalCents: 0, paidCents: 0, remainingCents: 0, withoutAmount: 0 })
})

test('ano soma todos os meses, com dezembro no segundo semestre', () => {
  const entries = monthsOfYear(2027).flatMap((month) => [
    { ...entry(100), month, expenseId: 'a' },
    { ...entry(10), month, expenseId: 'b' },
  ])
  const totals = yearTotals(entries)
  expect(totals.byMonth.get('2027-12-01')?.totalCents).toBe(110)
  expect(totals.byExpense.get('a')?.totalCents).toBe(1200)
  expect(totals.semesters[1].totalCents).toBe(660)
  expect(totals.semesters[2].totalCents).toBe(660)
  expect(totals.year.totalCents).toBe(1320)
})
