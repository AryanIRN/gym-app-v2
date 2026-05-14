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
  if (n.includes('dumbbell') || n.includes('dumbel') || n.includes('db ')) return false
  return BARBELL_KEYWORDS.some(k => n.includes(k))
}
