import { expect, test } from 'vitest'
import { civilDate, paintingFor, seasons } from './calendar'

test('seasons switch at the start of the local day in opposite hemispheres', () => {
  const expected = ['spring', 'summer', 'autumn', 'winter']
  for (const [index, month] of [3, 6, 9, 12].entries()) {
    const midnight = Date.UTC(2026, month - 1, 1) - 7 * 3600000
    for (const minute of [-1, 0]) {
      const date = civilDate(new Date(midnight + minute * 60000), 'Asia/Bangkok')
      expect(paintingFor(date, 'automatic', 'automatic', 35)).toBe(expected[(index + minute + 4) % 4])
      expect(paintingFor(date, 'automatic', 'automatic', -35)).toBe(expected[(index + minute + 2) % 4])
      for (const fixed of [...seasons, 'original'] as const) {
        expect(paintingFor(date, fixed, 'south', 35)).toBe(fixed)
      }
    }
  }
})

test('explicit hemisphere, equator fallback and fixed seasons need no location lookup', () => {
  const date = { year: 2026, month: 1, day: 1 }
  for (const latitude of [null, 0, 5, -5, 90, -90]) {
    expect(paintingFor(date, 'automatic', 'automatic', latitude)).toBe(
      latitude != null && latitude < 0 ? 'summer' : 'winter')
    expect(paintingFor(date, 'automatic', 'south', latitude)).toBe('summer')
    expect(paintingFor(date, 'automatic', 'north', latitude)).toBe('winter')
  }
})

test('zone changes at a fixed instant, leap days and the device calendar', () => {
  const instant = new Date('2026-02-28T17:00Z')
  expect(civilDate(instant, 'Asia/Bangkok')).toEqual({ year: 2026, month: 3, day: 1 })
  expect(civilDate(instant, 'UTC')).toEqual({ year: 2026, month: 2, day: 28 })
  expect(civilDate(new Date(2024, 1, 29), '')).toEqual({ year: 2024, month: 2, day: 29 })
  expect(civilDate(new Date('2026-12-31T17:00Z'), 'Asia/Bangkok')).toEqual({ year: 2027, month: 1, day: 1 })
})

test('skipped and repeated hours do not change the civil day', () => {
  for (const [before, after] of [
    ['2026-03-08T09:59Z', '2026-03-08T10:00Z'],
    ['2026-11-01T08:59Z', '2026-11-01T09:00Z'],
  ]) {
    expect(civilDate(new Date(before), 'America/Los_Angeles')).toEqual(
      civilDate(new Date(after), 'America/Los_Angeles'))
  }
})
