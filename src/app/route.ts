import { useSyncExternalStore } from 'react'

export const PAGES = ['inicio', 'mes', 'renda', 'ano', 'despesas', 'ajustes'] as const
export type PageId = (typeof PAGES)[number]
/** `#mes/vencidas`: a tela e um detalhe opcional. */
export interface Route { page: PageId; detail: string }

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const [page, detail = ''] = hash.slice(1).split('/')
  return { page: PAGES.find((p) => p === page) ?? 'inicio', detail }
}
export const go = (page: PageId, detail = '') => { window.location.hash = detail ? `${page}/${detail}` : page }
