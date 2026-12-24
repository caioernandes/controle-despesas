import { useState } from 'react'
import { api, isDemo } from '../../data/api'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { toCsv } from '../../domain/csv'
import { makeMonth, toIsoDate } from '../../domain/month'
import { KIND_LABEL, statusText } from '../../ui/labels'
import { getTheme, setTheme, type Theme } from '../../ui/theme'
import { Button, ErrorText, Select } from '../../ui/ui'

async function exportYear(year: number): Promise<string | null> {
  const [expenses, entries] = await Promise.all([api.listExpenses(), api.listEntries(makeMonth(year, 1), makeMonth(year, 12))])
  const byId = new Map(expenses.map((e) => [e.id, e]))
  const today = toIsoDate(new Date())
  const rows = entries.flatMap((e) => {
    const expense = byId.get(e.expenseId)
    return expense ? [{ ...e, name: expense.name, kind: KIND_LABEL[expense.kind], status: statusText(e, today) }] : []
  }).sort((a, b) => a.month.localeCompare(b.month) || a.name.localeCompare(b.name, 'pt-BR'))
  if (rows.length === 0) return `Não há despesas em ${year}.`
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `despesas-${year}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return null
}

async function signOut(): Promise<null> {
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) throw error
  return null
}

export function SettingsPage() {
  const [theme, change] = useState<Theme>(getTheme)
  const current = Math.max(new Date().getFullYear(), 2027)
  const [year, setYear] = useState(current)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<string | null>) {
    setBusy(true)
    setError('')
    try {
      setError((await action()) ?? '')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-xl font-semibold">Ajustes</h1>
      <Select label="Aparência" value={theme} onChange={(e) => { const next = e.target.value as Theme; change(next); setTheme(next) }}>
        <option value="system">Igual ao aparelho</option>
        <option value="light">Clara</option>
        <option value="dark">Escura</option>
      </Select>
      <div className="space-y-3">
        <Select label="Exportar um ano" hint="Arquivo CSV, que abre no Google Planilhas." value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {Array.from({ length: current - 2027 + 2 }, (_, i) => 2027 + i).map((y) => <option key={y}>{y}</option>)}
        </Select>
        <Button variant="secondary" disabled={busy} onClick={() => void run(() => exportYear(year))}>Baixar CSV</Button>
      </div>
      <ErrorText>{error}</ErrorText>
      {!isDemo && <Button variant="secondary" disabled={busy} onClick={() => void run(signOut)}>Sair</Button>}
    </div>
  )
}
