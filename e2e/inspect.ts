import type { Page } from '@playwright/test'

/** Textos com contraste abaixo de 4,5:1 (3:1 se grandes) e itens de toque com menos de 44 px no celular. */
export function inspect(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const rgba = (color: string) => {
      canvas.clearRect(0, 0, 1, 1)
      canvas.fillStyle = color
      canvas.fillRect(0, 0, 1, 1)
      const [r = 0, g = 0, b = 0, a = 0] = canvas.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255] as const
    }
    const luminance = (c: readonly number[]) => {
      const [r = 0, g = 0, b = 0] = c.slice(0, 3).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const over = (top: readonly number[], under: readonly number[]) => [0, 1, 2].map((i) => top[i]! * top[3]! + under[i]! * (1 - top[3]!))
    const background = (element: Element | null): number[] => {
      if (!element) return [255, 255, 255]
      const own = rgba(getComputedStyle(element).backgroundColor)
      return own[3] === 1 ? own.slice(0, 3) : over(own, background(element.parentElement))
    }
    const faint = new Set<string>()
    for (const element of document.querySelectorAll('body *')) {
      const text = [...element.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent?.trim()).join('')
      if (!text || !element.checkVisibility() || element.closest('.sr-only') || element.closest(':disabled')) continue
      const style = getComputedStyle(element)
      const under = background(element)
      const [a, b] = [luminance(over(rgba(style.color), under)), luminance(under)].sort((x, y) => y - x) as [number, number]
      const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700)
      if ((a + 0.05) / (b + 0.05) < (large ? 3 : 4.5)) faint.add(`${text.slice(0, 30)} ${((a + 0.05) / (b + 0.05)).toFixed(2)}`)
    }
    const small = new Set<string>()
    if (window.innerWidth <= 700) {
      for (const element of document.querySelectorAll('button, a, input:not([type=checkbox]), select')) {
        if (!element.checkVisibility() || element.closest('p, .mrow, .what, header, .year')) continue
        if (element.getBoundingClientRect().height < 43.5) small.add(`${element.textContent?.slice(0, 30)} ${element.getBoundingClientRect().height}`)
      }
    }
    const scroller = document.querySelector('[aria-label^="Tabela de"]')
    return {
      sideways: document.documentElement.scrollWidth - window.innerWidth,
      table: scroller ? scroller.scrollWidth - scroller.clientWidth : 0,
      faint: [...faint],
      small: [...small],
    }
  })
}
