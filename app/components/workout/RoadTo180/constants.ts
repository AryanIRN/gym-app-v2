// app/components/workout/RoadTo180/constants.ts
export const TARGET_GOAL = 180;
export const TARGET_DATE = new Date('2026-05-11');

export interface PhaseData {
  name: string;
  weeks: string;
  dates: string;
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

export const PHASE_INFO: Record<number, PhaseData> = {
  1: {
    name: "Fase 1: Massa & Basis",
    weeks: "Weken 1-4",
    dates: "16 feb – 15 mrt",
    topSingle: 140,
    workWeight: 125,
    workSets: 3,
    workReps: "6-8",
    focus: "Volume draaien. Haal je 3x8? Volgende week +2.5kg.",
    accessory: "Close Grip Bench Press",
    accSets: "3 sets x 8 reps",
    accDesc: "Handen op schouderbreedte. Focus op de triceps lockout."
  },
  2: {
    name: "Fase 2: Kracht-Transitie",
    weeks: "Weken 5-8",
    dates: "16 mrt – 12 apr",
    feelerWeight: 135,
    topSingle: 147.5,
    workWeight: 137.5,
    workSets: 3,
    workReps: "3-5",
    focus: "Kwaliteit boven kwantiteit. Zak 2.5kg als techniek wankelt.",
    accessory: "Floor Press",
    accSets: "3 sets x 5 reps",
    accDesc: "Traint explosiviteit vanuit het 1/4e dode punt."
  },
  3: {
    name: "Fase 3: De Peak",
    weeks: "Weken 9-11",
    dates: "13 apr – 3 mei",
    feelerWeight: 142.5,
    topSingle: 155,
    workWeight: 147.5,
    workSets: 2,
    workReps: "2",
    focus: "Wennen aan zware singles. Behoud techniek en snelheid.",
    accessory: "Lichte Techniek",
    accSets: "2 sets x 5 reps",
    accDesc: "Geen zware belasting meer voor de pezen."
  },
  4: {
    name: "Fase 4: De Deload",
    weeks: "Week 12",
    dates: "4 mei – 10 mei",
    topSingle: 100, // Max 80-100kg
    workWeight: 80,
    workSets: 2,
    workReps: "5",
    focus: "Actief herstel. Pezen laten rusten. Je moet 'hongerig' worden.",
    accessory: "Mobiliteit",
    accSets: "Stretching",
    accDesc: "Focus op schouderblad-retractie en rekken."
  },
  5: {
    name: "FINAL BOSS: 180 KG",
    weeks: "D-DAY",
    dates: "11 mei 2026",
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