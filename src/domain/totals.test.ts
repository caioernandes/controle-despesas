import { expect, test } from 'vitest'
import type { ExpenseKind } from './expense'
import { compareMonths, hasAmount, sumEntries, totalsByKind } from './totals'

const entry = (amountCents: number | null, paidCents = 0) => ({ amountCents, paidCents, dueDate: '2027-01-20' })

test('resumo do mês', () => {
  expect(sumEntries([entry(10000, 10000), entry(5000, 2000), entry(3000), entry(null), entry(0)])).toEqual({
    totalCents: 18000,
    paidCents: 12000,
    remainingCents: 6000,
    withoutAmount: 1,
    count: 5,
  })
})

test('pagar a mais em uma conta não esconde o que falta em outra', () => {
  expect(sumEntries([entry(1000, 1500), entry(2000)]).remainingCents).toBe(2000)
})

test('mês vazio soma zero, sem valor informado', () => {
  expect(sumEntries([])).toEqual({ totalCents: 0, paidCents: 0, remainingCents: 0, withoutAmount: 0, count: 0 })
  expect(hasAmount(sumEntries([]))).toBe(false)
  expect(hasAmount(sumEntries([entry(null)]))).toBe(false)
  expect(hasAmount(sumEntries([entry(null), entry(0)]))).toBe(true)
})

test('soma por tipo, da maior para a menor', () => {
  const of = (kind: ExpenseKind, cents: number | null) => ({ ...entry(cents), kind })
  expect(totalsByKind([of('tax', 100), of('card', 300), of('tax', 250), of('school', null)])).toEqual([['tax', 350], ['card', 300]])
})

test('só compara meses com todos os valores', () => {
  const full = sumEntries([entry(1000)])
  expect(compareMonths(sumEntries([entry(700)]), full)).toEqual({ diffCents: -300 })
  expect(compareMonths(sumEntries([entry(700), entry(null)]), full)).toEqual({ missing: 1 })
  expect(compareMonths(full, sumEntries([]))).toBeNull()
})
