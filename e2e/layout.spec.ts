import { expect, test } from '@playwright/test'
import { inspect } from './inspect'

// Dados fictícios em 18/03/2027, em todas as larguras do plano e nos dois temas.
const SCREENS = ['inicio', 'mes', 'renda', 'ano', 'despesas', 'ajustes']
const WIDTHS = [340, 390, 820, 1024, 1280, 1366, 1440, 1920]

for (const colorScheme of ['light', 'dark'] as const) {
  test(`telas sem rolagem lateral e com contraste, tema ${colorScheme}`, async ({ browser }) => {
    test.setTimeout(180_000)
    const context = await browser.newContext({ colorScheme, locale: 'pt-BR', reducedMotion: 'reduce' })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    await page.goto('http://127.0.0.1:5199/?exemplo&hoje=2027-03-18')
    for (const screen of SCREENS) {
      await page.evaluate((s) => { window.location.hash = s }, screen)
      await expect(page.locator('.top h1')).toBeVisible()
      await expect(page.locator('.skeleton')).toHaveCount(0)
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        const found = await inspect(page)
        expect.soft(found.sideways, `${screen} ${width}: rolagem lateral`).toBeLessThanOrEqual(0)
        expect.soft(found.faint, `${screen} ${width}: contraste`).toEqual([])
        expect.soft(found.small, `${screen} ${width}: toque menor que 44 px`).toEqual([])
        if (width >= 1280) expect.soft(found.table, `ano ${width}: 12 meses sem rolar`).toBeLessThanOrEqual(0)
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${screen}-${width}-${colorScheme}.png`, fullPage: true })
      }
    }
    expect(errors).toEqual([])
    await context.close()
  })
}
