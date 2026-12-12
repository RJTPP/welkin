import { expect, test } from 'vitest'
import { defaultSettings } from '../settings'
import { daylightSummary, lightingAt, skyAt, skyLabel } from './time'

const utc = { ...defaultSettings, timeZone: 'UTC' }
const instant = (hour: number, minute = 0) => new Date(Date.UTC(2026, 2, 21, hour, minute))

test('changing the manual zone immediately changes daylight at the same instant', () => {
  const noon = instant(12)
  const original = skyAt(noon, utc)
  expect(original.day).toBe(1)
  expect(skyAt(noon, { ...utc, timeZone: 'Pacific/Tarawa' }).night).toBe(1)
  expect(skyAt(noon, utc)).toEqual(original)
})

test('matched dawn and dusk have opposite palettes with the same exposure', () => {
  const dawn = skyAt(instant(6, 15), utc)
  const dusk = skyAt(instant(17, 45), utc)
  expect(dawn.elevation).toBeCloseTo(dusk.elevation)
  expect(dawn.morning).toBe(1)
  expect(dusk.morning).toBe(0)
  expect(dawn.day).toBeCloseTo(dusk.day)
  expect(dawn.lamps).toBeCloseTo(dusk.lamps)
  expect(dawn.lamps).toBeGreaterThan(0)
  expect(dawn.lamps).toBeLessThan(1)
})

test.each([
  { key: 'day', low: 3, high: 24, rising: true },
  { key: 'night', low: -15, high: -3, rising: false },
  { key: 'morning', low: 0.35, high: 0.65, rising: false },
  { key: 'lamps', low: -4, high: 7, rising: false },
] as const)('$key eases in and out without jumps at its thresholds', ({ key, low, high, rising }) => {
  const weight = (x: number) => key === 'morning' ? lightingAt(0, x).morning : lightingAt(x, 0.5)[key]
  expect(weight(low - 1)).toBe(rising ? 0 : 1)
  expect(weight(high + 1)).toBe(rising ? 1 : 0)
  expect(weight((low + high) / 2)).toBeCloseTo(0.5)
  const epsilon = (high - low) * 0.0001
  for (const edge of [low, high]) {
    expect(weight(edge - epsilon)).toBeCloseTo(weight(edge + epsilon), 6)
  }
})

test('equatorial daylight and lamps remain continuous across a full day', () => {
  const equator = { ...utc, latitude: 0, longitude: 0 }
  let previous = skyAt(instant(0), equator)
  let largestStep = 0
  for (let m = 1; m <= 1440; m++) {
    const next = skyAt(instant(0, m), equator)
    for (const key of ['day', 'night', 'morning', 'lamps'] as const) {
      largestStep = Math.max(largestStep, Math.abs(next[key] - previous[key]))
    }
    previous = next
  }
  // The steepest ramp spans 11 degrees. The sun moves about 0.25 degrees per minute.
  expect(largestStep).toBeLessThan(0.04)
})

test('offline fallback stays aligned to the selected wall clock', () => {
  expect(skyLabel(instant(6), utc)).toBe('Sunrise')
  expect(skyLabel(instant(18), utc)).toBe('Sunset')
  expect(skyLabel(instant(12), utc)).toBe('Daylight')
  expect(skyLabel(instant(0), utc)).toBe('Night')
  const east = { ...utc, timeZone: 'Asia/Tokyo' }
  expect(skyLabel(instant(21), east)).toBe('Sunrise')
  expect(skyAt(instant(0), utc).sunY).toBeCloseTo(skyAt(instant(23, 59), utc).sunY, 4)
})

test('manual hours override coordinates across midnight and preserve lunar phase', () => {
  const location = { ...utc, latitude: 0, longitude: 0 }
  const manual = { ...location, sunrise: '22:00', sunset: '04:00' }
  expect(skyLabel(instant(1), location)).toBe('Night')
  expect(skyLabel(instant(1), manual)).toBe('Daylight')
  expect(skyLabel(instant(4), manual)).toBe('Sunset')
  expect(skyAt(instant(23, 59), manual)).toMatchObject({ day: 1, lamps: 0 })
  expect(skyAt(instant(24), manual)).toMatchObject({ day: 1, lamps: 0 })
  expect(skyAt(instant(12), manual).phase).toBe(skyAt(instant(12), location).phase)
})

test('low winter noon keeps partial daylight at the same local hour as summer noon', () => {
  const location = { ...utc, latitude: 60, longitude: 0 }
  const summer = skyAt(new Date('2026-06-21T12:00Z'), location)
  const winter = skyAt(new Date('2026-12-21T12:00Z'), location)
  expect(summer.day).toBe(1)
  expect(winter.day).toBeGreaterThan(0)
  expect(winter.day).toBeLessThan(0.2)
  expect(winter.night).toBe(0)
})

test('polar seasons have finite coordinates and opposite light levels', () => {
  const northern = { ...utc, latitude: 89, longitude: 10 }
  const summer = skyAt(new Date('2026-06-21T00:00Z'), northern)
  const winter = skyAt(new Date('2026-12-21T12:00Z'), northern)
  expect(summer.elevation).toBeGreaterThan(20)
  expect(winter.elevation).toBeLessThan(-20)
  expect(summer.day).toBeGreaterThan(0.95)
  expect(summer).toMatchObject({ night: 0, lamps: 0 })
  expect(winter).toMatchObject({ day: 0, night: 1, lamps: 1 })
  for (const frame of [summer, winter]) expect(Object.values(frame).every(Number.isFinite)).toBe(true)
})

test('longitude changes solar time and lunar phase evolves over the month', () => {
  const location = { ...utc, latitude: 0, longitude: 0 }
  const noon = skyAt(instant(12), location)
  expect(noon.elevation).toBeGreaterThan(85)
  expect(skyLabel(instant(12), { ...location, longitude: 180 })).toBe('Night')
  const fortnight = skyAt(new Date(+instant(12) + 14 * 86400000), location)
  expect(Math.abs(noon.phase - fortnight.phase)).toBeGreaterThan(0.4)
})

test('polar twilight does not announce a sunrise or sunset without crossings', () => {
  const pole = { ...utc, latitude: 90, longitude: 0 }
  expect(skyLabel(new Date('2026-03-18T12:00Z'), pole)).toBe('Twilight')
})

test('the illustrative moon moves smoothly through the full moon limb change', () => {
  const before = skyAt(new Date('2026-06-29T23:37:23Z'), utc)
  const after = skyAt(new Date('2026-06-29T23:37:24Z'), utc)
  expect(Math.hypot((after.moonX - before.moonX) * 480, (after.moonY - before.moonY) * 320)).toBeLessThan(0.1)
})

test('daylight summary supports manual overrides, polar days and mismatched zones', () => {
  const day = new Date('2026-06-21T23:50Z')
  expect(daylightSummary(day, utc).rise).toBe('06:00')
  const polar = { ...utc, latitude: 89, longitude: 10 }
  expect(daylightSummary(day, polar).set).toBe('No sunset')
  expect(daylightSummary(day, { ...polar, sunrise: '22:00', sunset: '04:00' }).rise).toBe('22:00')
  expect(daylightSummary(day, { ...utc, latitude: 0, longitude: 0, timeZone: 'Pacific/Kiritimati' }).rise).toMatch(/^(19|20):/)
})

test('does not lose the first sunset after polar day', () => {
  const summary = daylightSummary(new Date('2026-07-27T12:00Z'), { ...utc, latitude: 70, longitude: 0 })
  expect(summary.rise).toBe('No sunrise')
  expect(summary.set).toMatch(/^23:5/)
})

test('reports both crossings when polar twilight lasts less than a minute', () => {
  const location = { ...utc, latitude: 74, longitude: 16.79 }
  const day = '2026-05-01T'
  const height = (time: string) => skyAt(new Date(day + time + 'Z'), location).elevation
  expect(height('22:49:00')).toBeGreaterThan(0)
  expect(height('22:49:30')).toBeLessThan(0)
  expect(height('22:50:00')).toBeGreaterThan(0)
  expect(daylightSummary(new Date(day + '12:00Z'), location)).toMatchObject({
    set: '22:49', rise: '22:49',
  })
})
