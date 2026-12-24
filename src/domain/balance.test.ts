import { expect, test } from 'vitest'
import { balanceLabel, isCoveredBy, isDueBeforePay, monthBalance, partBalances, yearBalance, type Bill, type Earning } from './balance'
import { addMonths, dueDate, monthsOfYear } from './month'
import { incomePartOf, partOf, payDate, type PayPart } from './parts'

const bill = (month: string, day: number, amountCents: number | null, paidCents = 0, choice: PayPart | null = null): Bill => ({
  expenseId: `d${day}`, amountCents, paidCents, dueDate: dueDate(month, day), slot: partOf(month, day, choice),
})
const earning = (month: string, payDay: number | null, amountCents: number | null, ownerId: string | null = 'a', receivedOn: string | null = null): Earning => ({
  ownerId, payDay, amountCents, receivedOn, expectedOn: payDate(month, payDay), slot: incomePartOf(month, payDay),
})

const bills = [
  bill('2027-02-01', 28, 10000, 10000), bill('2027-03-01', 10, 50000, 20000), bill('2027-03-01', 20, null),
  bill('2027-03-01', 25, 90000), bill('2027-03-01', 30, 7000),
]
const earnings = [
  earning('2027-02-01', null, 100000, 'a', '2027-02-26'), earning('2027-03-01', 5, 40000, 'b'),
  earning('2027-03-01', 20, 80000), earning('2027-03-01', null, 100000),
]

test('sobra do mês conta o salário do fim do mês anterior e as contas de 28 a 27', () => {
  const march = monthBalance('2027-03-01', bills, earnings)
  expect(march.income).toMatchObject({ totalCents: 220000, receivedCents: 100000, pendingCents: 120000 })
  expect(march.expenses).toMatchObject({ totalCents: 150000, paidCents: 30000, withoutAmount: 1 })
  expect(march).toMatchObject({ balanceCents: 70000, incomplete: true, known: true })
  expect(monthBalance('2027-04-01', bills, earnings)).toMatchObject({ balanceCents: 93000, incomplete: false })
})

test('cada parte tem a sua renda por pessoa, as suas contas e a sua sobra', () => {
  const [first, second] = partBalances('2027-03-01', bills, earnings)
  expect(first).toMatchObject({ payDate: '2027-02-26', byOwner: [['a', 100000], ['b', 40000]], balanceCents: 80000, incomplete: false })
  expect(second).toMatchObject({ payDate: '2027-03-19', byOwner: [['a', 80000]], balanceCents: -10000, incomplete: true })
  expect(isCoveredBy(second, first)).toBe(true)
  expect(isCoveredBy(first, second)).toBe(false)
})

test('a soma das partes é sempre a sobra do mês', () => {
  const months = [addMonths('2027-01-01', -1), ...monthsOfYear(2027)]
  const choices: (PayPart | null)[] = [null, 'first', 'second', 'next']
  const manyBills = months.flatMap((m, i) => Array.from({ length: 31 }, (_, d) => bill(m, d + 1, (i + 1) * 137 + d * 911, 0, choices[(i + d) % 4]!)))
  const manyEarnings = months.flatMap((m, i) => [earning(m, null, 90001 + i), earning(m, 20, 80003), earning(m, 5, 71234, 'b'), earning(m, (i % 31) + 1, 555, null)])
  for (const month of monthsOfYear(2027)) {
    const [first, second] = partBalances(month, manyBills, manyEarnings)
    expect(first.balanceCents + second.balanceCents).toBe(monthBalance(month, manyBills, manyEarnings).balanceCents)
  }
  const year = yearBalance(2027, manyBills, manyEarnings)
  expect([...year.byMonth.values()].reduce((sum, b) => sum + b.balanceCents, 0)).toBe(year.year.balanceCents)
  expect(year.semesters[1].balanceCents + year.semesters[2].balanceCents).toBe(year.year.balanceCents)
})

test('sem renda informada a sobra não é conhecida', () => {
  expect(monthBalance('2027-03-01', bills, []).known).toBe(false)
  expect(monthBalance('2027-03-01', bills, [earning('2027-03-01', 20, null)])).toMatchObject({ known: false, incomplete: true })
})

test('o ano marca só os meses incompletos', () => {
  const year = yearBalance(2027, bills, earnings)
  expect(year.byMonth.get('2027-03-01')?.incomplete).toBe(true)
  expect(year.byMonth.get('2027-04-01')?.incomplete).toBe(false)
  expect(year.semesters[1].incomplete).toBe(true)
  expect(year.semesters[2].incomplete).toBe(false)
})

test('avisa a conta que vence antes de o salário cair', () => {
  expect(isDueBeforePay(bill('2027-03-01', 30, 7000), [])).toBe(true)
  expect(isDueBeforePay(bill('2027-03-01', 31, 7000), [])).toBe(false)
  expect(isDueBeforePay(bill('2027-03-01', 30, 7000, 7000), [])).toBe(false)
  expect(isDueBeforePay(bill('2027-03-01', 10, 7000), [])).toBe(false)
  // Salário recebido antes da data prevista
  expect(isDueBeforePay(bill('2027-03-01', 30, 7000), [earning('2027-03-01', null, 1, 'a', '2027-03-30')])).toBe(false)
})

test.each([
  [100, '2027-03-01', 'Deve sobrar'], [0, '2027-04-01', 'Deve sobrar'], [100, '2027-02-01', 'Sobrou'],
  [-1, '2027-03-01', 'Vai faltar'], [-1, '2027-02-01', 'Faltou'],
])('texto da sobra: %i em %s', (cents, month, label) => {
  expect(balanceLabel(cents, month, '2027-03-01')).toBe(label)
})
