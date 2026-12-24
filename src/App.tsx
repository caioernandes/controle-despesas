import { CalendarCheck, House, List, Settings, Table2, Wallet, X, type LucideIcon } from 'lucide-react'
import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { HomeProvider, useHome } from './app/HomeData'
import { PageTop } from './app/PageTop'
import { useRoute, type PageId } from './app/route'
import { isDemo } from './data/api'
import { AuthGate } from './features/auth/AuthGate'
import { ExpensesPage } from './features/expenses/ExpensesPage'
import { HomePage } from './features/home/HomePage'
import { IncomePage } from './features/income/IncomePage'
import { MonthPage } from './features/month/MonthPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { YearPage } from './features/year/YearPage'
import { TipLayer } from './ui/charts'
import { Logo } from './ui/marks'
import { Empty, LoadState } from './ui/ui'

const NAV: Record<PageId, { label: string; Icon: LucideIcon; page: ReactNode }> = {
  inicio: { label: 'Início', Icon: House, page: <HomePage /> },
  mes: { label: 'Mês', Icon: CalendarCheck, page: <MonthPage /> },
  renda: { label: 'Renda', Icon: Wallet, page: <IncomePage /> },
  ano: { label: 'Ano', Icon: Table2, page: <YearPage /> },
  despesas: { label: 'Despesas', Icon: List, page: <ExpensesPage /> },
  ajustes: { label: 'Ajustes', Icon: Settings, page: <SettingsPage /> },
}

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

function ToastBar() {
  const { toast, setToast, busy } = useHome()
  if (!toast) return null
  return (
    <div role={toast.error ? 'alert' : 'status'} className="toast">
      <span className="min-w-0">{toast.text}</span>
      {toast.undo && <button type="button" disabled={busy} onClick={toast.undo}>Desfazer</button>}
      {toast.error && <button type="button" aria-label="Fechar aviso" onClick={() => setToast(null)}><X size={18} aria-hidden /></button>}
    </div>
  )
}

function Main() {
  const { page, detail } = useRoute()
  const { data, error, reload, setToast } = useHome()
  useEffect(() => { window.scrollTo(0, 0); setToast(null) }, [page, detail, setToast])
  const current = NAV[page]
  // Ajustes funciona mesmo sem os dados: é por lá que se sai da conta.
  const outsider = data !== null && !data.members.some((m) => m.id === data.me)
  // O topo escuro do celular só existe quando há resumo para mostrar nele.
  const withHero = page === 'inicio' && data !== null && !outsider && data.expenses.length + data.incomes.length > 0
  return (
    <div className="app">
      <nav aria-label="Principal" className="side">
        <div className="brand"><Logo /><span>Controle de Despesas</span></div>
        {Object.entries(NAV).map(([id, { label, Icon }]) => (
          <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined} className={id === 'ajustes' ? 'end' : undefined}>
            <Icon size={20} aria-hidden />{label}
          </a>
        ))}
      </nav>
      <main className={`main ${withHero ? 'at-home' : ''}`}>
        {data && error && page !== 'ajustes' && (
          <p role="alert" className="mb-3 rounded-lg bg-warn-bg px-4 py-2 text-sm font-medium text-warn">
            Não foi possível atualizar; os números podem estar antigos. <button type="button" className="min-h-8 underline" onClick={reload}>Tentar de novo</button>
          </p>
        )}
        {page === 'ajustes' || (data && !outsider) ? current.page : (
          <>
            <PageTop title={current.label} />
            {outsider ? <div className="panel"><Empty title="Sua conta ainda não está ligada à casa."><p>Peça para quem cuida do app fazer essa ligação.</p></Empty></div>
              : <LoadState error={error} onRetry={reload} />}
          </>
        )}
      </main>
      <ToastBar />
      <TipLayer />
    </div>
  )
}

export default function App() {
  const online = useOnline()
  return (
    <>
      {!online && <p role="alert" className="bg-warn-bg p-3 text-center text-sm font-medium text-warn">Sem internet. É preciso conexão para mostrar e salvar os dados.</p>}
      {isDemo && <p className="bg-warn-bg px-3 py-1 text-center text-sm text-warn">Demonstração com dados fictícios: tudo some ao recarregar.</p>}
      <AuthGate><HomeProvider><Main /></HomeProvider></AuthGate>
    </>
  )
}
