import { expect, test } from 'vitest'
import { defaultSettings } from '../settings'
import { skyAt, skyLabel } from './time'

const utc = { ...defaultSettings, timeZone: 'UTC' }
const instant = (hour: number, minute = 0) => new Date(Date.UTC(2026, 2, 21, hour, minute))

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
  expect(skyAt(instant(12), manual).phase).toBe(skyAt(instant(12), location).phase)
})

test('polar seasons have finite coordinates and opposite light levels', () => {
  const northern = { ...utc, latitude: 89, longitude: 10 }
  const summer = skyAt(new Date('2026-06-21T00:00Z'), northern)
  const winter = skyAt(new Date('2026-12-21T12:00Z'), northern)
  expect(summer.elevation).toBeGreaterThan(20)
  expect(winter.elevation).toBeLessThan(-20)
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
