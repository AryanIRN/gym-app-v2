/** Het beetje markdown dat de coach gebruikt, als blokken om te tekenen. */
export type Block =
  | { t: 'h'; text: string }
  | { t: 'p'; text: string }
  | { t: 'list'; ordered: boolean; start: number; items: { text: string; deep: boolean }[] }

const BULLET = /^(\s*)[-*•]\s+(.*)$/
const NUMBER = /^(\s*)(\d{1,2})[.)]\s+(.*)$/

export function parseBlocks(src: string): Block[] {
  const out: Block[] = []
  let gap = true // na een lege regel begint een nieuwe alinea
  for (const raw of src.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { gap = true; continue }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line) || /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(line)) { gap = true; continue } // streep of tabelrand
    const last = out[out.length - 1]
    const h = /^\s*#{1,6}\s+(.*)$/.exec(line)
    const b = BULLET.exec(line)
    const n = b ? null : NUMBER.exec(line)
    if (h) out.push({ t: 'h', text: h[1].replace(/\*\*/g, '') })
    else if (b || n) {
      const deep = (b ?? n)![1].length >= 2
      const text = b ? b[2] : n![3]
      if (last?.t === 'list' && (last.ordered === !!n || deep)) last.items.push({ text, deep })
      else out.push({ t: 'list', ordered: !!n, start: n ? Number(n[2]) : 1, items: [{ text, deep: false }] })
    } else if (/^\s*\|.*\|\s*$/.test(line)) {
      // tabellen passen niet op een telefoon: elke rij een regel
      out.push({ t: 'p', text: line.trim().slice(1, -1).split('|').map(c => c.trim()).filter(Boolean).join(' · ') })
    } else if (last?.t === 'list' && !gap && /^\s{2,}/.test(raw)) last.items[last.items.length - 1].text += ' ' + line.trim()
    else if (last?.t === 'p' && !gap) last.text += '\n' + line.trim()
    else out.push({ t: 'p', text: line.trim() })
    gap = false
  }
  return out
}

export interface Span { text: string; style?: 'b' | 'i' }

export function parseInline(src: string): Span[] {
  const out: Span[] = []
  let from = 0
  for (const m of src.matchAll(/\*\*(.+?)\*\*|(?<![\w*])\*(?![\s*])([^*\n]+?)\*(?![\w*])|`([^`\n]+)`/g)) {
    if (m.index > from) out.push({ text: src.slice(from, m.index) })
    out.push(m[1] !== undefined ? { text: m[1], style: 'b' } : m[2] !== undefined ? { text: m[2], style: 'i' } : { text: m[3] })
    from = m.index + m[0].length
  }
  // tijdens het binnenkomen staat er soms al een ** zonder einde
  const rest = src.slice(from).replace(/\*\*/g, '')
  if (rest) out.push({ text: rest })
  return out
}
