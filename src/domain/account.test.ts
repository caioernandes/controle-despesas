import { describe, expect, it } from 'vitest'
import { checkNewPassword, inviteLink, readInviteCode, readName, readStartLink } from './account'

describe('conta', () => {
  it('lê o nome sem espaços nas pontas, com limite', () => {
    expect(readName('  Ana ')).toEqual({ ok: true, name: 'Ana' })
    expect(readName('  ').ok).toBe(false)
    expect(readName('x'.repeat(40)).ok).toBe(true)
    expect(readName('x'.repeat(41)).ok).toBe(false)
  })
  it('confere a senha nova', () => {
    expect(checkNewPassword('123456789', '123456789')).toHaveProperty('password')
    expect(checkNewPassword('1234567890', '1234567891')).toHaveProperty('again')
    expect(checkNewPassword('1234567890', '1234567890')).toEqual({})
  })
  it('aceita o código digitado de vários jeitos', () => {
    expect(readInviteCode(' 1a2b 3c4d-5E6F ')).toBe('1A2B-3C4D-5E6F')
    expect(readInviteCode('1A2B-3C4D')).toBeNull()
    expect(readInviteCode('1A2B-3C4D-5E6G')).toBeNull()
  })
  it('entende o link aberto', () => {
    expect(readStartLink(new URL(inviteLink('https://site.test', '1A2B-3C4D-5E6F')).hash)).toEqual({ invite: '1A2B-3C4D-5E6F', expired: false })
    expect(readStartLink('#convite/abc')).toEqual({ invite: '', expired: false })
    expect(readStartLink('#error=access_denied&error_code=otp_expired&error_description=x')).toEqual({ invite: null, expired: true })
    expect(readStartLink('#mes/vencidas')).toEqual({ invite: null, expired: false })
    expect(readStartLink('#access_token=x&type=recovery')).toEqual({ invite: null, expired: false })
    expect(readStartLink('')).toEqual({ invite: null, expired: false })
  })
})
