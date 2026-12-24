import { expect, test } from 'vitest'
import { toCsv } from './csv'

test('gera CSV brasileiro e neutraliza fórmulas', () => {
  const csv = toCsv([
    { direction: 'Saída', month: '2027-01-01', name: 'Água; "casa"', kind: 'Conta', owner: 'Família', date: '2027-01-20', amountCents: 123456, settledCents: 0, settledOn: null, status: 'A pagar', settledBy: null, note: '=1+1' },
    { direction: 'Entrada', month: '2027-02-01', name: 'Salário', kind: 'Renda', owner: 'Ana', date: '2027-01-29', amountCents: 5000, settledCents: 5000, settledOn: '2027-01-29', status: 'Recebida', settledBy: 'Ana', note: null },
  ])
  const lines = csv.split('\r\n')
  expect(lines[0]?.startsWith('\ufeffMês;Entrada ou saída;Nome')).toBe(true)
  expect(lines[1]).toBe(`01/2027;Saída;"Água; ""casa""";Conta;Família;20/01/2027;1234,56;0,00;;A pagar;;'=1+1`)
  expect(lines[2]).toBe('02/2027;Entrada;Salário;Renda;Ana;29/01/2027;50,00;50,00;29/01/2027;Recebida;Ana;')
})
