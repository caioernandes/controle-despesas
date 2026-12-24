import { ChevronLeft, ChevronRight, Plus, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { addMonths } from '../domain/month'
import { monthTitle } from '../ui/labels'
import { useHome } from './HomeData'

export function PageTop({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children?: ReactNode }) {
  return (
    <div className="top">
      <h1>{title}</h1>
      {children}
      <a href="#ajustes" className="gear" aria-label="Ajustes"><Settings size={20} aria-hidden /></a>
      {action && <button type="button" className="btn new" onClick={onAction} aria-label={action}><Plus size={20} aria-hidden /><span>{action}</span></button>}
    </div>
  )
}

function Stepper({ label, unit, onMove }: { label: string; unit: string; onMove: (by: -1 | 1) => void }) {
  return (
    <div className="step">
      <button type="button" aria-label={`${unit} anterior`} onClick={() => onMove(-1)}><ChevronLeft size={20} aria-hidden /></button>
      <b aria-live="polite">{label}</b>
      <button type="button" aria-label={`Próximo ${unit.toLowerCase()}`} onClick={() => onMove(1)}><ChevronRight size={20} aria-hidden /></button>
    </div>
  )
}

export function MonthStepper() {
  const { month, setMonth } = useHome()
  return <Stepper unit="Mês" label={monthTitle(month)} onMove={(by) => setMonth(addMonths(month, by))} />
}
export function YearStepper() {
  const { month, setMonth } = useHome()
  return <Stepper unit="Ano" label={month.slice(0, 4)} onMove={(by) => setMonth(addMonths(month, by * 12))} />
}
