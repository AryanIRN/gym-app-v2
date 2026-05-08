'use client'
import { useCallback, useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Health, type HealthDataType, type Workout } from '@capgo/capacitor-health'

/**
 * useHealthData — wraps @capgo/capacitor-health (Health Connect on Android,
 * HealthKit on iOS). On web everything is a no-op and `available` is false.
 *
 * Samsung Health, Google Fit, Garmin etc. all sync into Health Connect on
 * Android, so a single auth flow gives us their combined data.
 */

// The plugin's type union evolved between versions; cast to be tolerant of
// either older or newer @capgo/capacitor-health installs.
const READ_TYPES = ([
  'steps',
  'heartRate',
  'restingHeartRate',
  'totalCalories',
  'sleep',
  'workouts',
  'weight',
  'bodyFat',
] as unknown) as HealthDataType[]
const WRITE_TYPES = (['workouts'] as unknown) as HealthDataType[]

export interface TodayHealthStats {
  steps: number
  caloriesKcal: number
  avgHeartRate: number | null
  restingHeartRate: number | null
  sleepMinutes: number
  weightKg: number | null
}

export interface HealthHookState {
  available: boolean
  authorized: boolean
  loading: boolean
  error: string | null
}

function startOfTodayISO(): string {
  const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString()
}
function nowISO(): string { return new Date().toISOString() }
function daysAgoISO(n: number): string {
  const d = new Date(); d.setDate(d.getDate() - n); d.setHours(0, 0, 0, 0); return d.toISOString()
}

export function useHealthData() {
  const [state, setState] = useState<HealthHookState>({
    available: false,
    authorized: false,
    loading: true,
    error: null,
  })

  // Initial probe — only attempt on a native Capacitor platform
  useEffect(() => {
    let cancelled = false
    const probe = async () => {
      if (!Capacitor.isNativePlatform()) {
        if (!cancelled) setState({ available: false, authorized: false, loading: false, error: null })
        return
      }
      try {
        const { available } = await Health.isAvailable()
        if (!available) {
          if (!cancelled) setState({ available: false, authorized: false, loading: false, error: null })
          return
        }
        const auth = await Health.checkAuthorization({ read: READ_TYPES, write: WRITE_TYPES })
        const isAuthorized = auth.readAuthorized.length > 0
        if (!cancelled) setState({ available: true, authorized: isAuthorized, loading: false, error: null })
      } catch (e: any) {
        if (!cancelled) setState({ available: false, authorized: false, loading: false, error: e?.message || 'Onbekende fout' })
      }
    }
    probe()
    return () => { cancelled = true }
  }, [])

  /** Trigger the Health Connect permission dialog. */
  const requestAuth = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return false
    setState(s => ({ ...s, loading: true, error: null }))
    try {
      const result = await Health.requestAuthorization({ read: READ_TYPES, write: WRITE_TYPES })
      const authorized = result.readAuthorized.length > 0
      setState(s => ({ ...s, authorized, loading: false }))
      return authorized
    } catch (e: any) {
      setState(s => ({ ...s, loading: false, error: e?.message || 'Auth mislukt' }))
      return false
    }
  }, [])

  /** Aggregate today's vitals into a single object. */
  const fetchTodayStats = useCallback(async (): Promise<TodayHealthStats | null> => {
    if (!Capacitor.isNativePlatform()) return null
    const start = startOfTodayISO()
    const end = nowISO()
    try {
      const [steps, calories, hr, rest, sleep, weight] = await Promise.all([
        Health.readSamples({ dataType: 'steps', startDate: start, endDate: end }).catch(() => ({ samples: [] })),
        Health.readSamples({ dataType: 'totalCalories', startDate: start, endDate: end }).catch(() => ({ samples: [] })),
        Health.readSamples({ dataType: 'heartRate', startDate: start, endDate: end }).catch(() => ({ samples: [] })),
        Health.readSamples({ dataType: 'restingHeartRate', startDate: daysAgoISO(2), endDate: end, limit: 1 }).catch(() => ({ samples: [] })),
        Health.readSamples({ dataType: 'sleep', startDate: daysAgoISO(1), endDate: end }).catch(() => ({ samples: [] })),
        Health.readSamples({ dataType: 'weight', startDate: daysAgoISO(30), endDate: end, limit: 1 }).catch(() => ({ samples: [] })),
      ])

      const stepsTotal = steps.samples.reduce((a: number, s: any) => a + (s.value || 0), 0)
      const caloriesTotal = calories.samples.reduce((a: number, s: any) => a + (s.value || 0), 0)
      const hrValues = hr.samples.map((s: any) => s.value).filter((v: number) => v > 0)
      const avgHR = hrValues.length > 0 ? Math.round(hrValues.reduce((a: number, b: number) => a + b, 0) / hrValues.length) : null
      const restingHR = rest.samples[0]?.value ? Math.round(rest.samples[0].value) : null
      const weightKg = weight.samples[0]?.value ? Math.round(weight.samples[0].value * 10) / 10 : null

      // Sleep: sum durations of asleep states (skip 'awake', 'inBed' standalone)
      const sleepMin = sleep.samples.reduce((acc: number, s: any) => {
        if (s.sleepState === 'awake') return acc
        const ms = new Date(s.endDate).getTime() - new Date(s.startDate).getTime()
        return acc + Math.max(0, ms / 60000)
      }, 0)

      return {
        steps: Math.round(stepsTotal),
        caloriesKcal: Math.round(caloriesTotal),
        avgHeartRate: avgHR,
        restingHeartRate: restingHR,
        sleepMinutes: Math.round(sleepMin),
        weightKg,
      }
    } catch (e: any) {
      setState(s => ({ ...s, error: e?.message || 'Lezen mislukt' }))
      return null
    }
  }, [])

  /** Pull recent workouts from Health Connect (last N days). */
  const fetchRecentWorkouts = useCallback(async (days: number = 7): Promise<Workout[]> => {
    if (!Capacitor.isNativePlatform()) return []
    try {
      // queryWorkouts is on the plugin runtime; types may not surface it.
      const HealthAny: any = Health
      if (typeof HealthAny.queryWorkouts !== 'function') return []
      const result = await HealthAny.queryWorkouts({
        startDate: daysAgoISO(days),
        endDate: nowISO(),
        limit: 50,
        ascending: false,
      })
      return result.workouts || []
    } catch {
      return []
    }
  }, [])

  /**
   * Write a TITAN session back to Health Connect as a strength-training
   * workout. Lets Samsung Health / Google Fit see your gym time too.
   */
  const writeSession = useCallback(async (startDate: Date, endDate: Date) => {
    if (!Capacitor.isNativePlatform()) return false
    try {
      await Health.saveSample({
        dataType: 'workouts' as HealthDataType,
        value: Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 60000)),
        unit: 'minute',
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        metadata: {
          workoutType: 'strengthTraining',
          source: 'TITAN CORE',
        },
      })
      return true
    } catch {
      return false
    }
  }, [])

  /** Open Health Connect's settings screen so the user can revoke/grant. */
  const openSettings = useCallback(async () => {
    const HealthAny: any = Health
    if (typeof HealthAny.openHealthConnectSettings === 'function') {
      try { await HealthAny.openHealthConnectSettings() } catch {}
    }
  }, [])

  return {
    ...state,
    requestAuth,
    fetchTodayStats,
    fetchRecentWorkouts,
    writeSession,
    openSettings,
  }
}
