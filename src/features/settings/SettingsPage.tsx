import { useState, type ReactNode } from 'react'
import { START, useHome, type HomeData } from '../../app/HomeData'
import { PageTop } from '../../app/PageTop'
import { todayIso } from '../../app/today'
import { isDemo } from '../../data/api'
import { errorMessage } from '../../data/errors'
import { supabase } from '../../data/supabase'
import { toCsv, type CsvRow } from '../../domain/csv'
import { incomeView, KIND_LABEL, statusView } from '../../ui/labels'
import { getTheme, setTheme, type Theme } from '../../ui/theme'
import { Button, ErrorText, Segmented } from '../../ui/ui'
import { Invite } from './Invite'
import { PasswordDialog } from './PasswordDialog'
import { ProfileDialog } from './ProfileDialog'

function yearRows(data: HomeData, year: string): CsvRow[] {
  const today = todayIso()
  const bills = data.bills.filter((b) => b.slot.month.startsWith(year)).map((b): CsvRow => ({
    direction: 'Saída', month: b.slot.month, name: b.expense.name, kind: KIND_LABEL[b.expense.kind], owner: data.nameOf(b.expense.ownerId), date: b.dueDate,
    amountCents: b.amountCents, settledCents: b.paidCents, settledOn: b.paidOn, status: statusView(b, today).text,
    settledBy: b.settledBy ? data.nameOf(b.settledBy) : null, note: b.note,
  }))
  const earnings = data.earnings.filter((e) => e.slot.month.startsWith(year)).map((e): CsvRow => ({
    direction: 'Entrada', month: e.slot.month, name: e.income.name, kind: 'Renda', owner: data.nameOf(e.ownerId), date: e.expectedOn,
    amountCents: e.amountCents, settledCents: e.receivedOn ? e.amountCents ?? 0 : 0, settledOn: e.receivedOn, status: incomeView(e).text,
    settledBy: e.settledBy ? data.nameOf(e.settledBy) : null, note: e.note,
  }))
  return [...earnings, ...bills].sort((a, b) => a.month.localeCompare(b.month) || a.direction.localeCompare(b.direction) || a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'pt-BR'))
}

function download(rows: CsvRow[], year: string) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `despesas-${year}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Line({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4 first:border-0">
      <div className="min-w-0 flex-1 basis-56"><h2 className="text-[15px]">{title}</h2><p className="sm muted">{text}</p></div>
      {children}
    </div>
  )
}

export function SettingsPage() {
  const { data, month } = useHome()
  const [theme, change] = useState<Theme>(getTheme)
  const [open, setOpen] = useState<'profile' | 'password' | null>(null)
  const [message, setMessage] = useState('')
  const [passwordNote, setPasswordNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const chosenYear = month.slice(0, 4) < START.slice(0, 4) ? START.slice(0, 4) : month.slice(0, 4)

  function exportYear() {
    if (!data) return
    const rows = yearRows(data, chosenYear)
    setMessage(rows.length === 0 ? `Não há nada em ${chosenYear} para exportar.` : '')
    if (rows.length > 0) download(rows, chosenYear)
  }
  async function signOut() {
    setBusy(true)
    setError('')
    const result = await supabase.auth.signOut({ scope: 'local' })
    setBusy(false)
    if (result.error) setError(errorMessage(result.error))
  }
  const others = data?.members.filter((m) => m.id !== data.me).map((m) => m.name) ?? []
  const me = data?.members.find((m) => m.id === data.me)?.name

  return (
    <>
      <PageTop title="Ajustes" />
      <div className="panel max-w-2xl">
        {data && me && <Line title="Meu perfil" text={<>{me}<br /><span className="break-all">{data.email}</span></>}><Button variant="line" onClick={() => setOpen('profile')}>Editar perfil</Button></Line>}
        {me && <Line title="Quem usa" text={others.length > 0 ? `${me} (você) e ${others.join(', ')}. Todos veem e alteram os mesmos dados.` : 'Só você, por enquanto.'} />}
        {me && <Invite />}
        <Line title="Aparência" text="Vale só para este aparelho.">
          <Segmented label="Aparência" value={theme} onChange={(next) => { change(next); setTheme(next) }} options={[['system', 'Do aparelho'], ['light', 'Clara'], ['dark', 'Escura']]} />
        </Line>
        <Line title={`Exportar ${chosenYear}`} text={message || `Despesas e rendas em um arquivo CSV, que abre no Google Planilhas. Para outro ano, escolha-o antes na tela Ano.`}>
          <Button variant="line" disabled={!data} onClick={exportYear}>Baixar CSV</Button>
        </Line>
        {!isDemo && (
          <>
            <Line title="Senha" text={passwordNote || 'Vale só para a sua conta.'}><Button variant="line" onClick={() => setOpen('password')}>Alterar senha</Button></Line>
            <Line title="Sair" text="Sai da conta só neste aparelho."><Button variant="line" disabled={busy} onClick={() => void signOut()}>Sair</Button></Line>
          </>
        )}
      </div>
      <div className="mt-3"><ErrorText>{error}</ErrorText></div>
      {open === 'profile' && me && <ProfileDialog name={me} onClose={() => setOpen(null)} />}
      {open === 'password' && <PasswordDialog email={data?.email ?? ''} onClose={(note) => { setOpen(null); if (note) setPasswordNote(note) }} />}
    </>
  )
}
