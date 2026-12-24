import { expect, test, type Page, type Route } from '@playwright/test'
import { inspect } from './inspect'

const APP = 'http://127.0.0.1:5197'
const ME = '00000000-0000-4000-8000-000000000001'
const EMAIL = 'pessoa@example.test'
const PASSWORD = 'senha-de-teste-1'
const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: EMAIL, app_metadata: {}, user_metadata: {}, created_at: '2027-01-01T00:00:00Z' }
const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
const token = () => [part({ alg: 'HS256', typ: 'JWT' }), part({ sub: ME, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }), 'x'].join('.')
const session = () => ({ access_token: token(), refresh_token: 'x', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user })

interface Call { method: string; path: string; query: URLSearchParams; body: Record<string, unknown> }
type Answer = { status?: number; body: unknown }

/** Simula o Supabase; `answers` troca a resposta de um caminho. Qualquer outro endereço externo é bloqueado. */
async function fakeSupabase(page: Page, answers: Record<string, (call: Call) => Answer> = {}) {
  const calls: Call[] = []
  await page.route((url) => url.hostname !== '127.0.0.1', async (route: Route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.hostname !== 'supabase.test') return route.abort()
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers })
    const call: Call = { method: request.method(), path: url.pathname, query: url.searchParams, body: (request.postDataJSON() ?? {}) as Record<string, unknown> }
    calls.push(call)
    const standard = (): Answer => {
      if (url.pathname === '/auth/v1/user') return { body: user }
      if (url.pathname === '/rest/v1/home_members') return { body: request.method() === 'PATCH' ? { user_id: ME } : [{ user_id: ME, name: 'Pessoa' }] }
      if (url.pathname.startsWith('/rest/')) return { body: url.pathname.includes('/rpc/') ? null : [] }
      return { body: {} }
    }
    const { status = 200, body } = (answers[url.pathname] ?? standard)(call)
    return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) })
  })
  return { calls, last: (path: string, method = 'POST') => calls.filter((c) => c.path === path && c.method === method).at(-1) }
}
async function fill(page: Page, fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) await page.getByRole('textbox', { name: label, exact: true }).or(page.getByLabel(label, { exact: true })).first().fill(value)
}
async function signIn(page: Page) {
  await page.goto(APP)
  await fill(page, { 'E-mail': EMAIL, Senha: PASSWORD })
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible()
}
const withLogin = { '/auth/v1/token': (): Answer => ({ body: session() }) }
const account = { 'Seu nome': ' Ana ', 'E-mail': EMAIL, Senha: PASSWORD, 'Repita a senha': PASSWORD }

test.beforeEach(({ page }) => { page.on('pageerror', (e) => { throw e }) })

test('cria a conta pelo link do convite e já entra no app', async ({ page }) => {
  const api = await fakeSupabase(page, { '/auth/v1/signup': () => ({ body: session() }) })
  await page.goto(`${APP}/#convite/1A2B-3C4D-5E6F`)
  await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible()
  expect(page.url()).not.toContain('1A2B')
  await fill(page, { ...account, 'Repita a senha': 'outra-senha-1' })
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('alert')).toHaveText('As duas senhas não são iguais.')
  expect(api.last('/auth/v1/signup')).toBeUndefined()
  await fill(page, account)
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible()
  expect(api.last('/auth/v1/signup')?.body).toMatchObject({ email: EMAIL, data: { name: 'Ana', invite_code: '1A2B-3C4D-5E6F' } })
})

test('sem link pede o código, e explica convite recusado e e-mail repetido', async ({ page }) => {
  let answer: Answer = { status: 403, body: { code: 403, error_code: 'unknown', msg: 'Este convite não vale mais: ele venceu, já foi usado ou o código está errado. Peça outro a quem convidou você.' } }
  const api = await fakeSupabase(page, { '/auth/v1/signup': () => answer })
  await page.goto(APP)
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await fill(page, { ...account, 'Código do convite': '123' })
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('alert')).toContainText('12 letras e números')
  expect(api.last('/auth/v1/signup')).toBeUndefined()
  await fill(page, { 'Código do convite': '1a2b 3c4d 5e6f' })
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('alert')).toContainText('Este convite não vale mais')
  answer = { status: 422, body: { code: 422, error_code: 'user_already_exists', msg: 'User already registered' } }
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('alert')).toContainText('Já existe uma conta com esse e-mail')
})

test('esqueci a senha responde igual para qualquer e-mail', async ({ page }) => {
  let answer: Answer = { body: {} }
  await fakeSupabase(page, { '/auth/v1/recover': () => answer })
  for (const next of [answer, { status: 400, body: { code: 400, error_code: 'email_address_not_authorized', msg: 'Email address not authorized' } }]) {
    answer = next
    await page.goto('about:blank')
    await page.goto(APP)
    await page.getByRole('button', { name: 'Esqueci a senha' }).click()
    await fill(page, { 'E-mail': EMAIL })
    await page.getByRole('button', { name: 'Enviar link' }).click()
    await expect(page.getByRole('status')).toContainText('Se houver uma conta com esse e-mail')
  }
})

test('link vencido oferece pedir outro', async ({ page }) => {
  await fakeSupabase(page)
  await page.goto(`${APP}/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid`)
  await expect(page.getByRole('alert')).toContainText('venceu ou já foi usado')
  await expect(page.getByRole('button', { name: 'Enviar link' })).toBeVisible()
})

test('o link do e-mail abre a criação da nova senha', async ({ page }) => {
  const api = await fakeSupabase(page)
  await page.goto(`${APP}/#access_token=${token()}&expires_in=3600&refresh_token=x&token_type=bearer&type=recovery`)
  await expect(page.getByRole('heading', { name: 'Criar nova senha' })).toBeVisible()
  await fill(page, { 'Nova senha': 'nova-senha-123', 'Repita a nova senha': 'nova-senha-123' })
  await page.getByRole('button', { name: 'Salvar senha' }).click()
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible()
  expect(api.last('/auth/v1/user', 'PUT')?.body).toMatchObject({ password: 'nova-senha-123' })
  expect(api.last('/auth/v1/logout')?.query.get('scope')).toBe('others')
})

test('altera a senha com a atual e sai dos outros aparelhos', async ({ page }) => {
  let wrong = true
  const api = await fakeSupabase(page, {
    ...withLogin,
    '/auth/v1/user': (call) => (call.method === 'PUT' && wrong ? { status: 400, body: { code: 400, error_code: 'current_password_invalid', msg: 'Current password required when setting new password.' } } : { body: user }),
  })
  await signIn(page)
  await page.goto(`${APP}/#ajustes`)
  await page.getByRole('button', { name: 'Alterar senha' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(dialog.getByRole('alert').first()).toHaveText('Informe a senha atual.')
  await fill(page, { 'Senha atual': 'errada', 'Nova senha': 'nova-senha-123', 'Repita a nova senha': 'nova-senha-123' })
  await dialog.getByRole('button', { name: 'Mostrar: Nova senha', exact: true }).click()
  await expect(dialog.getByLabel('Nova senha', { exact: true })).toHaveAttribute('type', 'text')
  await dialog.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('A senha atual não confere.')
  wrong = false
  await fill(page, { 'Senha atual': PASSWORD })
  await dialog.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(page.getByText('Senha alterada. Os outros aparelhos saíram da conta.')).toBeVisible()
  expect(api.last('/auth/v1/user', 'PUT')?.body).toMatchObject({ password: 'nova-senha-123', current_password: PASSWORD })
  expect(api.last('/auth/v1/logout')?.query.get('scope')).toBe('others')
})

test('edita só o próprio nome e cria, copia e cancela o convite', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  let until: string | null = null
  const api = await fakeSupabase(page, {
    ...withLogin,
    '/rest/v1/rpc/create_invite': () => { until = '2099-01-08T12:00:00Z'; return { body: '1A2B-3C4D-5E6F' } },
    '/rest/v1/invites': (call) => { if (call.method === 'DELETE') until = null; return { body: until ? [{ expires_at: until }] : [] } },
  })
  await signIn(page)
  await page.goto(`${APP}/#ajustes`)
  await page.getByRole('button', { name: 'Editar perfil' }).click()
  await expect(page.getByRole('dialog')).toContainText(EMAIL)
  await fill(page, { 'Seu nome': '  Novo nome ' })
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const change = api.last('/rest/v1/home_members', 'PATCH')
  expect(change?.body).toEqual({ name: 'Novo nome' })
  expect(change?.query.get('user_id')).toBe(`eq.${ME}`)

  await page.getByRole('button', { name: 'Criar convite' }).click()
  await page.getByRole('button', { name: 'Copiar link' }).click()
  await expect(page.getByRole('button', { name: 'Link copiado' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${APP}/#convite/1A2B-3C4D-5E6F`)
  await page.getByRole('button', { name: 'Cancelar convite' }).click()
  await expect(page.getByRole('button', { name: 'Criar convite' })).toBeVisible()
})

test('o nome novo aparece em todo o app', async ({ page }) => {
  await page.goto('/?exemplo&hoje=2027-03-18#ajustes')
  await page.getByRole('button', { name: 'Editar perfil' }).click()
  await page.getByLabel('Seu nome').fill('Beto')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Beto (você) e Ana')).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Mês' }).click()
  await expect(page.locator('.mrow').filter({ hasText: 'Cartão Azul' })).toContainText('por Beto')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`telas de conta em todas as larguras, tema ${colorScheme}`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme, locale: 'pt-BR' })
    const page = await context.newPage()
    await fakeSupabase(page)
    const screens: Record<string, () => Promise<unknown>> = {
      entrar: () => page.goto(APP),
      criar: () => page.getByRole('button', { name: 'Criar conta' }).click(),
      esqueci: async () => { await page.getByRole('button', { name: 'Voltar para entrar' }).click(); await page.getByRole('button', { name: 'Esqueci a senha' }).click() },
    }
    for (const [name, open] of Object.entries(screens)) {
      await open()
      for (const width of [340, 390, 820, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 })
        const found = await inspect(page)
        expect.soft(found, `${name} ${width}`).toMatchObject({ faint: [], small: [] })
        expect.soft(found.sideways, `${name} ${width}`).toBeLessThanOrEqual(0)
        if (process.env.SHOTS && width === 390) await page.screenshot({ path: `${process.env.SHOTS}/conta-${name}-${colorScheme}.png`, fullPage: true })
      }
    }
    await context.close()
  })
}
