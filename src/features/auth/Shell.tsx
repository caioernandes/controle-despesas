import type { ReactNode } from 'react'
import { Logo } from '../../ui/marks'

export function Shell({ title, onBack, children }: { title: string; onBack?: () => void; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh content-center justify-items-center gap-6 p-5">
      <div className="brand text-lg"><Logo size={36} /><span>Controle de Despesas</span></div>
      <div className="panel w-full max-w-sm p-6">
        <h1 className="mb-5 text-2xl font-bold tracking-tight">{title}</h1>
        {children}
        {onBack && <button type="button" onClick={onBack} className="link mt-3 min-h-11">Voltar para entrar</button>}
      </div>
    </main>
  )
}
