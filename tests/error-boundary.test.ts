import { describe, it, expect } from 'vitest'
import { isChunkError } from '@/app/components/ui/ErrorBoundary'

describe('isChunkError', () => {
  it('herkent ontbrekende code na een nieuwe versie', () => {
    const e = new Error('Loading chunk 123 failed.'); e.name = 'ChunkLoadError'
    expect(isChunkError(e)).toBe(true)
    expect(isChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/_next/a.js'))).toBe(true)
    expect(isChunkError(new TypeError('Importing a module script failed.'))).toBe(true)
  })
  it('gewone fouten zijn geen chunk-fouten', () => {
    expect(isChunkError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false)
    expect(isChunkError('iets')).toBe(false)
  })
})
