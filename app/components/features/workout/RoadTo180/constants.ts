// app/components/workout/RoadTo180/constants.ts
export const TARGET_GOAL = 180;
// Target date opgeschoven naar juni vanwege de pols-reset half maart
export const TARGET_DATE = new Date('2026-06-08');

export interface PhaseData {
  name: string;
  weeks: string;
  dates: string;
  /** Inclusive start date of the phase (local time, midnight). */
  startDate: Date;
  /** Inclusive end date of the phase (local time, end of day). */
  endDate: Date;
  topSingle: number;
  feelerWeight?: number;
  workWeight: number;
  workSets: number;
  workReps: string;
  focus: string;
  accessory: string;
  accSets: string;
  accDesc: string;
}

export type PhaseId = 1 | 2 | 3 | 4 | 5

/**
 * Determine which phase a given date falls in.
 * Returns 1 for any date before the protocol starts and 5 for any date after.
 */
export function getPhaseForDate(d: Date = new Date()): PhaseId {
  const t = d.getTime()
  for (const id of [1, 2, 3, 4, 5] as PhaseId[]) {
    const phase = PHASE_INFO[id]
    if (t >= phase.startDate.getTime() && t <= phase.endDate.getTime()) return id
  }
  // Before protocol → phase 1; after final boss → stay on 5
  if (t < PHASE_INFO[1].startDate.getTime()) return 1
  return 5
}

export const PHASE_INFO: Record<number, PhaseData> = {
  1: {
    name: "Fase 1: De Comeback (Massa)",
    weeks: "Weken 1-4",
    dates: "15 mrt – 12 apr",
    startDate: new Date(2026, 2, 15),  // 15 mrt 2026
    endDate:   new Date(2026, 3, 12, 23, 59, 59),
    topSingle: 145,
    workWeight: 130, // Jouw huidige 130x5 niveau
    workSets: 3,
    workReps: "5-8",
    focus: "Pols testen. Volume draaien op 130kg. Easy? Volgende week +2.5kg.",
    accessory: "Incline Dumbbell Press",
    accSets: "3 sets tot falen (50kg+)",
    accDesc: "Bouw die dikke shelf. Push tot falen."
  },
  2: {
    name: "Fase 2: Kracht-Transitie",
    weeks: "Weken 5-8",
    dates: "13 apr – 10 mei",
    startDate: new Date(2026, 3, 13),
    endDate:   new Date(2026, 4, 10, 23, 59, 59),
    feelerWeight: 140,
    topSingle: 155,
    workWeight: 140,
    workSets: 3,
    workReps: "3-5",
    focus: "Kwaliteit en stabiliteit. Kleinere sprongen bovenin.",
    accessory: "Close Grip Bench Press",
    accSets: "3 sets x 6 reps",
    accDesc: "Triceps lockout voor de laatste 10cm."
  },
  3: {
    name: "Fase 3: De Peak",
    weeks: "Weken 9-11",
    dates: "11 mei – 31 mei",
    startDate: new Date(2026, 4, 11),
    endDate:   new Date(2026, 4, 31, 23, 59, 59),
    feelerWeight: 150,
    topSingle: 165,
    workWeight: 150,
    workSets: 2,
    workReps: "2",
    focus: "Zenuwstelsel laten wennen aan zware load. Geen falen hier.",
    accessory: "Triceps Rope Pushdowns",
    accSets: "3 sets x 12 reps",
    accDesc: "Alleen pomp en bloedtoevoer, geen zware gewrichten-belasting."
  },
  4: {
    name: "Fase 4: De Deload",
    weeks: "Week 12",
    dates: "1 jun – 7 jun",
    startDate: new Date(2026, 5, 1),
    endDate:   new Date(2026, 5, 7, 23, 59, 59),
    topSingle: 100,
    workWeight: 80,
    workSets: 2,
    workReps: "5",
    focus: "Actief herstel. Pezen in je pols laten genezen. Word hongerig.",
    accessory: "Adductor Machine",
    accSets: "3 sets x 15 reps",
    accDesc: "Leg drive basis versterken zonder de rug te belasten."
  },
  5: {
    name: "FINAL BOSS: 180 KG",
    weeks: "D-DAY",
    dates: "8 juni 2026",
    startDate: new Date(2026, 5, 8),
    endDate:   new Date(2026, 5, 8, 23, 59, 59),
    topSingle: 180,
    workWeight: 0,
    workSets: 0,
    workReps: "0",
    focus: "Hielen in de grond. Ademhaling vast. DRIVE!",
    accessory: "Victory",
    accSets: "Legend Status",
    accDesc: "Alleen de recordpoging telt vandaag."
  }
};