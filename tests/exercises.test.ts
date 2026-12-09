import { describe, it, expect } from 'vitest'
import { isBarbellExercise, exerciseKey } from '@/lib/exercises'

describe('isBarbellExercise', () => {
  it('volgt het materiaal tussen haakjes', () => {
    expect(isBarbellExercise('Bench Press (Barbell, Paused)')).toBe(true)
    expect(isBarbellExercise('French Press (EZ-Bar)')).toBe(true)
    expect(isBarbellExercise('Chest Press (Machine)')).toBe(false)
    expect(isBarbellExercise('Seated Row (Cable, V-Bar)')).toBe(false)
    expect(isBarbellExercise('Squat (Smith)')).toBe(false)
    expect(isBarbellExercise('Shoulder Press (Dumbbell)')).toBe(false)
  })
  it('valt terug op trefwoorden voor oude namen', () => {
    expect(isBarbellExercise('Bankdrukken')).toBe(true)
    expect(isBarbellExercise('Incline Dumbbell Press')).toBe(false)
    expect(isBarbellExercise('Lateral Raise')).toBe(false)
  })
})

describe('exerciseKey', () => {
  it('ziet varianten van dezelfde naam als dubbel', () => {
    expect(exerciseKey('hip thrust machine')).toBe(exerciseKey('Hip Thrust (Machine)'))
    expect(exerciseKey('Pull-up')).toBe(exerciseKey('pull up'))
    expect(exerciseKey('Pull-up')).not.toBe(exerciseKey('Weighted Pull-up'))
  })
})
