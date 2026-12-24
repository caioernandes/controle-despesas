import { defineConfig, devices } from '@playwright/test'

// Usa o Chrome instalado e o modo de demonstração: dados em memória, sem tocar no banco real.
export default defineConfig({
  testDir: 'e2e',
  use: { ...devices['Pixel 7'], baseURL: 'http://127.0.0.1:5199', locale: 'pt-BR', channel: 'chrome' },
  webServer: { command: 'npm run demo', url: 'http://127.0.0.1:5199', reuseExistingServer: false },
})
