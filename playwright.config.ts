import { defineConfig, devices } from '@playwright/test'

/**
 * Eind-tot-eindtests: de echte productie-build tegen een nep-Supabase
 * (e2e/mock-supabase.mjs). Bouw eerst met de mock-URL:
 *   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329 NEXT_PUBLIC_SUPABASE_ANON_KEY=e2e npm run build
 * en draai dan `npm run e2e`.
 */
const PORT = 3210

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 45_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Pixel 7'],
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  webServer: [
    {
      command: 'node e2e/mock-supabase.mjs',
      url: 'http://127.0.0.1:54329/__received',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
})
