import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // modules die lib/supabase importeren hebben een (nep-)URL nodig; er gaat nooit iets het net op
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'http://supabase.test',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-test-key',
      TZ: 'Europe/Amsterdam',
    },
  },
})
