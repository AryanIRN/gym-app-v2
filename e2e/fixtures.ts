import { test as base, expect, type Page } from '@playwright/test'
import { CHANGELOG_VERSION } from '../lib/changelog'

export const MOCK = 'http://127.0.0.1:54329'

// Een geldige (nep)sessie: zelfde vorm als wat supabase-js in de cookie zet.
const SESSION = {
  access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImF1ZCI6ImF1dGhlbnRpY2F0ZWQiLCJleHAiOjE4MjgyNjg0Njl9.c2ln',
  token_type: 'bearer',
  expires_in: 31_536_000,
  expires_at: Math.floor(Date.now() / 1000) + 31_536_000,
  refresh_token: 'e2e-refresh',
  user: {
    id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', role: 'authenticated',
    email: 'demo@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
  },
}

export type Received = { table: string; rows: Record<string, unknown>[] }[]

export const test = base.extend<{ app: Page; errors: string[] }>({
  errors: async ({}, provide) => { await provide([]) },
  app: async ({ page, context, baseURL, request }, provide) => {
    await request.post(`${MOCK}/__reset`)
    // storageKey van supabase-js: sb-<eerste deel van de hostnaam>-auth-token
    await context.addCookies([{
      name: 'sb-127-auth-token',
      value: 'base64-' + Buffer.from(JSON.stringify(SESSION)).toString('base64url'),
      url: baseURL!,
    }])
    await context.addInitScript((version) => {
      localStorage.setItem('titan_intro_seen', '1')
      localStorage.setItem('titan_setup_done', '1')
      localStorage.setItem('titan_whatsnew_seen', version)
    }, CHANGELOG_VERSION)
    await page.goto('/')
    await expect(page.locator('.today-stats')).toBeVisible()
    await provide(page)
  },
})

/** Alle inserts die de app naar de nep-database stuurde. */
export async function received(page: Page): Promise<Received> {
  const r = await page.request.get(`${MOCK}/__received`)
  return r.json()
}

export const nav = (page: Page, label: 'Coach' | 'Profiel') =>
  page.locator('nav').getByText(label, { exact: true }).click()

export { expect }
