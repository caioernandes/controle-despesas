import { expect, test } from 'vitest'
import { formatCents } from './money'

test('formata centavos em reais', () => {
  expect(formatCents(123456)).toBe('R$ 1.234,56')
  expect(formatCents(0)).toBe('R$ 0,00')
  expect(formatCents(5)).toBe('R$ 0,05')
})
