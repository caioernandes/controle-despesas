import { expect, test } from 'vitest'
import { dueByDay, groupByUrgency, matchesSearch, toSettle } from './agenda'
import type { Bill } from './balance'
import { dueDate } from './month'
import { partOf, type PayPart } from './parts'

const bill = (expenseId: string, month: string, day: number, amountCents: number | null, paidCents = 0, choice: PayPart | null = null): Bill => ({
  expenseId, amountCents, paidCents, dueDate: dueDate(month, day), slot: partOf(month, day, choice),
})
const ids = (bills: Bill[]) => bills.map((b) => b.expenseId)

test('vencimentos do dia 28 ao dia 27', () => {
  const days = dueByDay('2027-03-01', [bill('a', '2027-02-01', 28, 1), bill('b', '2027-03-01', 27, 1), bill('c', '2027-03-01', 28, 1)])
  expect(days).toHaveLength(28)
  expect(days[0]).toMatchObject({ date: '2027-02-28', bills: [{ expenseId: 'a' }] })
  expect(days.at(-1)).toMatchObject({ date: '2027-03-27', bills: [{ expenseId: 'b' }] })
  expect(days.flatMap((d) => ids(d.bills))).toEqual(['a', 'b'])
})

test('conta trazida à mão para o mês também aparece', () => {
  const days = dueByDay('2027-03-01', [bill('a', '2027-03-01', 30, 1, 0, 'second')])
  expect(days.at(-1)).toMatchObject({ date: '2027-03-30', bills: [{ expenseId: 'a' }] })
})

test('separa vencidas, a vencer e pagas', () => {
  const groups = groupByUrgency([
    bill('vencida', '2027-03-01', 12, 100), bill('hoje', '2027-03-01', 18, 100), bill('sem valor', '2027-03-01', 20, null),
    bill('paga', '2027-03-01', 5, 100, 100), bill('sem cobrança', '2027-03-01', 6, 0),
  ], '2027-03-18')
  expect(ids(groups.late)).toEqual(['vencida'])
  expect(ids(groups.upcoming)).toEqual(['hoje', 'sem valor'])
  expect(ids(groups.done)).toEqual(['paga', 'sem cobrança'])
})

test('no mês atual, entram as vencidas antigas e as que vencem até o fim do mês', () => {
  const bills = [
    bill('30/03', '2027-03-01', 30, 100), bill('05/04', '2027-04-01', 5, 100), bill('12/03', '2027-03-01', 12, 100),
    bill('10/02', '2027-02-01', 10, 100), bill('paga', '2027-02-01', 11, 100, 100),
  ]
  expect(ids(toSettle('2027-03-01', '2027-03-01', bills, '2027-03-18'))).toEqual(['10/02', '12/03', '30/03'])
  expect(ids(toSettle('2027-04-01', '2027-03-01', bills, '2027-03-18'))).toEqual(['30/03', '05/04'])
  expect(ids(toSettle('2027-02-01', '2027-03-01', bills, '2027-03-18'))).toEqual(['10/02'])
})

test('busca sem acentos nem maiúsculas', () => {
  expect(matchesSearch('Água e Esgoto', ' agua')).toBe(true)
  expect(matchesSearch('Cartão Azul', 'CARTAO')).toBe(true)
  expect(matchesSearch('Energia', 'agua')).toBe(false)
  expect(matchesSearch('Energia', '')).toBe(true)
})
