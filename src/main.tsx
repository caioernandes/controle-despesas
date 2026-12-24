import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Antes do Supabase, que também lê o endereço ao iniciar.
import './app/startLink'
import App from './App.tsx'
import './index.css'
import { initTheme } from './ui/theme'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
