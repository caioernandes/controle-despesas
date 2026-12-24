import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../data/errors'

interface State<T> { load: unknown; data: T | null; error: string | null }

/** Carrega dados e ignora respostas que chegam depois de uma troca de tela ou mês. `load` deve ser estável (useCallback). */
export function useLoad<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<State<T>>({ load, data: null, error: null })
  useEffect(() => {
    let current = true
    load().then(
      (data) => current && setState({ load, data, error: null }),
      (error: unknown) => current && setState((s) => ({ load, data: s.load === load ? s.data : null, error: errorMessage(error) })),
    )
    return () => { current = false }
  }, [load, attempt])
  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const fresh = state.load === load
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, reload }
}
