import { useState } from 'react'
import { errorMessage } from '../data/errors'

/** Executa uma gravação, com aviso de erro e botão ocupado. */
export function useAction(onDone: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
      onDone()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }
  return { busy, error, setError, run: (action: () => Promise<void>) => void run(action) }
}
