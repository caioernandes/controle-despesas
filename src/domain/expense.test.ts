import { expect, test } from 'vitest'
import { expenseStats, periodProgress, readExpenseForm, type ExpenseForm, type ExpenseInput } from './expense'

const form: ExpenseForm = {
  name: ' Internet ', kind: 'household', beneficiary: '', dueDay: '20', amount: '1.234,56',
  firstMonth: '2027-01', lastMonth: '', installmentsTotal: '', firstInstallment: '',
  ownerId: '', payPart: '',
}

test('lê uma despesa comum', () => {
  expect(readExpenseForm(form)).toEqual({
    ok: true,
    value: {
      name: 'Internet', kind: 'household', beneficiary: null, dueDay: 20, defaultAmountCents: 123456,
      firstMonth: '2027-01-01', lastMonth: null, installmentsTotal: null, firstInstallment: null, ownerId: null, payPart: null,
    },
  })
})

test('financiamento calcula o último mês pelas parcelas', () => {
  const result = readExpenseForm({ ...form, kind: 'loan', installmentsTotal: '48', firstInstallment: '15' })
  expect(result.ok && result.value.lastMonth).toBe('2029-10-01')
})

test.each<[string, Partial<ExpenseForm>]>([
  ['sem nome', { name: '  ' }],
  ['dia 0', { dueDay: '0' }],
  ['dia 32', { dueDay: '32' }],
  ['dia quebrado', { dueDay: '1,5' }],
  ['valor ambíguo', { amount: '12.5' }],
  ['sem primeiro mês', { firstMonth: '' }],
  ['fim antes do começo', { lastMonth: '2026-12' }],
  ['financiamento sem total', { kind: 'loan', firstInstallment: '1' }],
  ['parcela maior que o total', { kind: 'loan', installmentsTotal: '10', firstInstallment: '11' }],
])('recusa %s', (_, change) => {
  expect(readExpenseForm({ ...form, ...change }).ok).toBe(false)
})

test('andamento conta só o que está pago por inteiro', () => {
  const school: ExpenseInput = {
    name: 'Escola', kind: 'school', beneficiary: null, dueDay: 5, defaultAmountCents: 10000,
    firstMonth: '2027-01-01', lastMonth: '2027-12-01', installmentsTotal: null, firstInstallment: null, ownerId: null, payPart: null,
  }
  const entry = (amountCents: number, paidCents: number) => ({ amountCents, paidCents, dueDate: '2027-01-05' })
  expect(periodProgress(school, [entry(10000, 10000), entry(10000, 500), entry(0, 0)])).toEqual({ paid: 1, left: 10, total: 11, leftCents: 100000 })
  expect(periodProgress({ ...school, lastMonth: null }, [])).toBeNull()
})

test('financiamento que começa na parcela 15 de 48 já tem 14 pagas', () => {
  const read = readExpenseForm({ ...form, kind: 'loan', amount: '100', installmentsTotal: '48', firstInstallment: '15' })
  if (!read.ok) throw new Error(read.error)
  expect(periodProgress(read.value, [])).toEqual({ paid: 14, left: 34, total: 48, leftCents: 340000 })
  expect(periodProgress(read.value, [{ amountCents: 10000, paidCents: 10000, dueDate: '2027-01-20' }])?.paid).toBe(15)
})

test('o erro diz em qual campo está', () => {
  expect(readExpenseForm({ ...form, dueDay: '40' })).toMatchObject({ ok: false, field: 'dueDay' })
  expect(readExpenseForm({ ...form, amount: '12.5' })).toMatchObject({ ok: false, field: 'amount' })
})

test('média e maior valor ignoram meses futuros, zerados e sem valor', () => {
  const entry = (month: string, amountCents: number | null) => ({ month, amountCents })
  const entries = [entry('2027-01-01', 100), entry('2027-02-01', 201), entry('2027-03-01', null), entry('2027-04-01', 0), entry('2027-05-01', 9999)]
  expect(expenseStats(entries, '2027-04-01')).toEqual({ averageCents: 151, highestCents: 201 })
  expect(expenseStats([entry('2027-03-01', null)], '2027-04-01')).toBeNull()
})
