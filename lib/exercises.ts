const BARBELL_KEYWORDS = [
  'bench', 'bankdruk', 'bankpressen',
  'squat', 'kniebuig',
  'deadlift', 'rdl', 'romanian',
  'press', 'drukken', 'overhead', 'military', 'ohp',
  'row', 'roeien', 'pendlay',
  'clean', 'snatch', 'jerk',
  'hip thrust', 'thruster',
  'good morning',
  'shrug', 'shrugs',
  'curl barbell', 'barbell curl',
  'front squat', 'back squat', 'high bar', 'low bar',
]

export function isBarbellExercise(name: string): boolean {
  if (!name) return false
  const n = name.toLowerCase()
  // Namen als "Squat (Barbell)" of "Chest Press (Machine)" zeggen het zelf.
  if (/\((barbell|ez-bar)\b/.test(n)) return true
  if (/\((dumbbell|cable|machine|smith|plate|pec deck|decline\b)/.test(n)) return false
  if (n.includes('dumbbell') || n.includes('dumbel') || n.includes('db ')) return false
  return BARBELL_KEYWORDS.some(k => n.includes(k))
}

/** Vergelijkingssleutel: hoofdletters, spaties en leestekens tellen niet mee. */
export function exerciseKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}
