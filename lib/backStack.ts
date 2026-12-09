/**
 * Stapel van dingen die "terug" eerst willen afhandelen (pop-ups, sheets, de
 * geleide sessie). De terugknop sluit altijd het bovenste; pas als de stapel
 * leeg is gaat terug naar het vorige scherm. Zie useTitanData.
 */
type Handler = () => void

const stack: { id: number; handler: Handler }[] = []
const listeners = new Set<() => void>()
let nextId = 1

const emit = () => listeners.forEach(l => l())

/** Zet een handler bovenop de stapel; de teruggegeven functie haalt hem weg. */
export function pushBack(handler: Handler): () => void {
  const id = nextId++
  stack.push({ id, handler })
  emit()
  return () => {
    const i = stack.findIndex(e => e.id === id)
    if (i !== -1) { stack.splice(i, 1); emit() }
  }
}

/** Roept de bovenste handler aan. false als er niets open stond. */
export function handleBack(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top.handler()
  return true
}

export function backStackSize(): number {
  return stack.length
}

export function subscribeBackStack(cb: () => void): () => void {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}
