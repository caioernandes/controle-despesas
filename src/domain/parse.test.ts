import { expect, test } from 'vitest'
import { parseCents } from './parse'

test.each([
  ['1.234,56', 123456],
  ['1234,56', 123456],
  ['1234', 123400],
  ['1.234', 123400],
  ['1.234.567,8', 123456780],
  ['0', 0],
  ['0,07', 7],
  ['R$ 41,9', 4190],
  ['  70 ', 7000],
])('entende %s', (text, cents) => {
  expect(parseCents(text)).toEqual({ ok: true, cents })
})

test.each(['', '   ', 'abc', '12.5', '1234.56', '1,234.56', '1.23,45', '1,234', '-5', '1e3', '10 20', '99999999999'])(
  'recusa "%s"',
  (text) => {
    expect(parseCents(text).ok).toBe(false)
  },
)
