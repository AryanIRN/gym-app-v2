/**
 * Een schema uit de chat bewaren. De coach zet onder zijn antwoord een blok:
 *
 *   ```schema
 *   Push A
 *   - Bench Press (Barbell)
 *   ```
 *
 * Dat blok tonen we niet als tekst maar als kaart met een opslaan-knop.
 */
import { nameKey } from '@/lib/logs'

export interface CoachSchema { naam: string; oefeningen: string[] }

const BLOCK = /```schema[^\S\n]*\n([\s\S]*?)```/gi

export function splitSchemas(text: string): { text: string; schemas: CoachSchema[] } {
  const schemas: CoachSchema[] = []
  for (const [, body] of text.matchAll(BLOCK)) {
    const lines = body.split('\n').map(l => l.trim()).filter(Boolean)
    const naam = (lines.find(l => !/^[-*]/.test(l)) ?? 'Schema van de coach').replace(/^(naam|schema)\s*:\s*/i, '').replace(/\*\*/g, '').slice(0, 60)
    const oefeningen = [...new Set(lines.filter(l => /^[-*]\s/.test(l)).map(l => l.replace(/^[-*]\s+/, '').trim()).filter(Boolean))]
    if (oefeningen.length) schemas.push({ naam, oefeningen })
  }
  // tijdens het binnenkomen is het blok nog niet af: verberg het begin alvast
  return { text: text.replace(BLOCK, '').replace(/```schema[\s\S]*$/i, '').trim(), schemas }
}

/** Koppelt de namen aan oefeningen uit de app; onbekende namen apart. */
export function matchSchema(s: CoachSchema, list: { naam: string; categorie: string | null }[]) {
  const by = new Map(list.map(o => [nameKey(o.naam), o]))
  const found = s.oefeningen.flatMap(n => by.get(nameKey(n)) ?? [])
  return { found, missing: s.oefeningen.filter(n => !by.has(nameKey(n))) }
}
