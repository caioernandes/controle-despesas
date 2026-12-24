import { CarFront, Check, CircleDashed, Clock, Contrast, CreditCard, GraduationCap, Landmark, Pencil, Tag as TagIcon, TriangleAlert, Zap, type LucideIcon } from 'lucide-react'
import type { ExpenseKind } from '../domain/expense'
import type { StatusView, Tone } from './labels'

export const KIND_ICON: Record<ExpenseKind, LucideIcon> = {
  card: CreditCard, household: Zap, school: GraduationCap, loan: CarFront, tax: Landmark, other: TagIcon,
}
export const TONE_ICON: Record<Tone, LucideIcon> = { paid: Check, part: Contrast, late: TriangleAlert, due: Clock, none: Pencil }

export function KindIcon({ kind }: { kind: ExpenseKind }) {
  const Icon = KIND_ICON[kind]
  return <span className="ico"><Icon size={20} aria-hidden /></span>
}

export function StatusTag({ view }: { view: StatusView }) {
  const Icon = view.tone === 'none' && view.text.startsWith('Sem ') && view.text !== 'Sem valor' ? CircleDashed : TONE_ICON[view.tone]
  return <span className={`tag t-${view.tone}`}><Icon size={14} strokeWidth={2.4} aria-hidden />{view.text}</span>
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#58c690" />
      <path d="M9 23v-5M16 23V9M23 23v-9" stroke="#0c2a33" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}
