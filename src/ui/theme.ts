export type Theme = 'system' | 'light' | 'dark'
const KEY = 'despesas-tema'
const media = window.matchMedia('(prefers-color-scheme: dark)')

export function getTheme(): Theme {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

function apply() {
  const theme = getTheme()
  const dark = theme === 'dark' || (theme === 'system' && media.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1519' : '#eef2f3')
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme)
  apply()
}

export function initTheme() {
  apply()
  media.addEventListener('change', apply)
}
