import { defineConfig, devices } from '@playwright/test'

// Usa o Chrome instalado e o modo de demonstração: dados em memória, sem tocar no banco real.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  use: { ...devices['Pixel 7'], baseURL: 'http://127.0.0.1:5199', locale: 'pt-BR', channel: 'chrome' },
  webServer: [
    { command: 'npm run demo', url: 'http://127.0.0.1:5199', reuseExistingServer: false },
    // Telas de conta: o app de verdade, com um endereço de Supabase que não existe e é simulado nos testes.
    {
      command: 'npx vite --host 127.0.0.1 --port 5197 --strictPort', url: 'http://127.0.0.1:5197', reuseExistingServer: false,
      env: { VITE_SUPABASE_URL: 'http://supabase.test', VITE_SUPABASE_KEY: 'teste' },
    },
  ],
})
