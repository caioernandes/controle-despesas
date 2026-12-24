import { CalendarCheck, List, Settings, Table2 } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { isDemo } from './data/api'
import { AuthGate } from './features/auth/AuthGate'
import { ExpensesPage } from './features/expenses/ExpensesPage'
import { MonthPage } from './features/month/MonthPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { YearPage } from './features/year/YearPage'

const TABS = [
  { id: 'mes', label: 'Mês', Icon: CalendarCheck, Page: MonthPage },
  { id: 'ano', label: 'Ano', Icon: Table2, Page: YearPage },
  { id: 'despesas', label: 'Despesas', Icon: List, Page: ExpensesPage },
  { id: 'ajustes', label: 'Ajustes', Icon: Settings, Page: SettingsPage },
] as const

const fromHash = () => TABS.find((t) => `#${t.id}` === window.location.hash) ?? TABS[0]

function subscribeOnline(notify: () => void) {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

/** Relê o estado ao começar a escutar, para não perder uma queda durante a abertura. */
const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine)

function Main() {
  const [tab, setTab] = useState(fromHash)
  useEffect(() => {
    const update = () => { setTab(fromHash()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const { Page } = tab
  return (
    <div className="md:flex">
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-48 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3">
        {TABS.map(({ id, label, Icon }) => (
          <a key={id} href={`#${id}`} aria-current={tab.id === id ? 'page' : undefined} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-base ${tab.id === id ? 'font-semibold text-accent md:bg-idle-bg' : 'text-muted'}`}>
            <Icon size={20} aria-hidden />{label}
          </a>
        ))}
      </nav>
      <main className={`mx-auto w-full min-w-0 p-4 pb-36 md:p-8 ${tab.id === 'ano' ? '' : 'max-w-2xl'}`}>
        {isDemo && <p className="mb-3 text-sm text-warn">Demonstração: os dados somem ao recarregar.</p>}
        <Page />
      </main>
    </div>
  )
}

export default function App() {
  const online = useOnline()
  return (
    <>
      {!online && <p role="alert" className="bg-warn-bg p-3 text-center text-sm font-medium text-warn">Sem internet. É preciso conexão para mostrar e salvar os dados.</p>}
      <AuthGate><Main /></AuthGate>
    </>
  )
}
