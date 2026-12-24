import { expect, test } from 'vitest'
import { incomeStatusOf, readIncomeForm, type IncomeForm } from './income'

const form: IncomeForm = {
  name: ' Salário ', ownerId: 'p1', when: 'last-business-day', payDay: '', amount: '3.100,00',
  firstMonth: '2026-12', lastMonth: '', once: false,
}

test('situação da renda', () => {
  const of = (amountCents: number | null, receivedOn: string | null = null) => incomeStatusOf({ amountCents, receivedOn, expectedOn: '2027-01-20' })
  expect(of(null)).toBe('no-amount')
  expect(of(0)).toBe('none')
  expect(of(100)).toBe('pending')
  expect(of(100, '2027-01-20')).toBe('received')
})

test('lê renda no último dia útil e em dia fixo', () => {
  expect(readIncomeForm(form)).toEqual({
    ok: true,
    value: { name: 'Salário', ownerId: 'p1', payDay: null, defaultAmountCents: 310000, firstMonth: '2026-12-01', lastMonth: null },
  })
  const fixed = readIncomeForm({ ...form, when: 'day', payDay: '20', ownerId: '', amount: '' })
  expect(fixed.ok && fixed.value).toMatchObject({ payDay: 20, ownerId: null, defaultAmountCents: null })
})

test('renda de uma vez só fica em um único mês', () => {
  const once = readIncomeForm({ ...form, once: true, lastMonth: '2028-01' })
  expect(once.ok && once.value.lastMonth).toBe('2026-12-01')
})

test.each<[string, Partial<IncomeForm>, string]>([
  ['sem nome', { name: ' ' }, 'name'],
  ['dia 0', { when: 'day', payDay: '0' }, 'payDay'],
  ['dia 32', { when: 'day', payDay: '32' }, 'payDay'],
  ['dia vazio', { when: 'day', payDay: '' }, 'payDay'],
  ['valor ambíguo', { amount: '12.5' }, 'amount'],
  ['sem mês', { firstMonth: '' }, 'firstMonth'],
  ['fim antes do começo', { lastMonth: '2026-11' }, 'lastMonth'],
])('recusa %s', (_, change, field) => {
  expect(readIncomeForm({ ...form, ...change })).toMatchObject({ ok: false, field })
})
