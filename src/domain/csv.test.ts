import { expect, test } from 'vitest'
import { toCsv } from './csv'

test('gera CSV brasileiro e neutraliza fórmulas', () => {
  const csv = toCsv([
    { month: '2027-01-01', name: 'Água; "casa"', kind: 'Conta', dueDate: '2027-01-20', amountCents: 123456, paidCents: 0, paidOn: null, status: 'A pagar', note: '=1+1' },
    { month: '2027-02-01', name: 'C6', kind: 'Cartão', dueDate: '2027-02-10', amountCents: null, paidCents: 0, paidOn: null, status: 'Sem valor', note: null },
  ])
  const lines = csv.split('\r\n')
  expect(lines[0]?.startsWith('\ufeffMês;Despesa')).toBe(true)
  expect(lines[1]).toBe(`01/2027;"Água; ""casa""";Conta;20/01/2027;1234,56;0,00;;A pagar;'=1+1`)
  expect(lines[2]).toBe('02/2027;C6;Cartão;10/02/2027;;0,00;;Sem valor;')
})
