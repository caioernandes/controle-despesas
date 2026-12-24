import { Eye, EyeOff, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type FormEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'

const variants = { primary: '', line: 'line', danger: 'danger' }

export function Button({ variant = 'primary', small, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; small?: boolean }) {
  return <button type="button" {...props} className={`btn ${variants[variant]} ${small ? 's' : ''} ${className}`} />
}

function Labeled({ id, label, hint, error, children }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-late">{error}</p>
        : hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  )
}

interface FieldExtras { label: string; hint?: ReactNode; error?: string }
const describe = (id: string, { hint, error }: Omit<FieldExtras, 'label'>) => ({
  id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
})

export function Field({ label, hint, error, ...props }: InputHTMLAttributes<HTMLInputElement> & FieldExtras) {
  const id = useId()
  return <Labeled {...{ id, label, hint, error }}><input {...props} {...describe(id, { hint, error })} className="field" /></Labeled>
}

/** Senha com botão para mostrar o que foi digitado. */
export function PasswordField({ label, hint, error, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & FieldExtras) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <Labeled {...{ id, label, hint, error }}>
      <div className="relative">
        <input autoCapitalize="none" spellCheck={false} {...props} {...describe(id, { hint, error })} type={shown ? 'text' : 'password'} className="field pr-12!" />
        <button type="button" aria-label={`Mostrar: ${label}`} aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted"><Icon size={20} aria-hidden /></button>
      </div>
    </Labeled>
  )
}

export function Select({ label, hint, error, ...props }: SelectHTMLAttributes<HTMLSelectElement> & FieldExtras) {
  const id = useId()
  return <Labeled {...{ id, label, hint, error }}><select {...props} {...describe(id, { hint, error })} className="field" /></Labeled>
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}
    </div>
  )
}

/** Formulário em janela: ocupa a tela toda no celular, com o botão de salvar sempre visível. */
export function FormDialog({ title, onClose, onSubmit, busy, children, submitLabel = 'Salvar' }: {
  title: string; onClose: () => void; onSubmit: () => void; busy: boolean; children: ReactNode; submitLabel?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  const submit = (event: FormEvent) => { event.preventDefault(); onSubmit() }
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} className="sheet">
      <form onSubmit={submit} noValidate>
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-lg"><X size={20} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        <div className="sheet-foot"><Button type="submit" disabled={busy} className="w-full">{submitLabel}</Button></div>
      </form>
    </dialog>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="text-sm font-medium text-late">{children}</p> : null
}

/** O formato da tela em cinza enquanto os dados chegam; com erro, diz o que houve e o que fazer. */
export function LoadState({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (error) {
    return (
      <div className="panel grid justify-items-center gap-4 p-8 text-center">
        <ErrorText>{error}</ErrorText>
        <Button variant="line" onClick={onRetry}>Tentar de novo</Button>
      </div>
    )
  }
  return (
    <div role="status" className="stack">
      <span className="sr-only">Carregando…</span>
      <div className="skeleton h-28" />
      <div className="skeleton h-96" />
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  )
}
