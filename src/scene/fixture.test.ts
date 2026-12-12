import { expect, test } from 'vitest'
import { fixtureFrame } from './fixture'

test('a full preview day includes dusk, daylight and night with bounded lighting', () => {
  for (let month = 0; month < 12; month++) {
    const at = (minute: number) => fixtureFrame(new Date(2026, month, 15, 0, minute), 0)
    expect(at(0).day).toBe(0)
    expect(at(720).day).toBe(1)
    expect(at(720).sunX).toBeCloseTo(0.5)
    let peak = 0
    for (let m = 0; m < 1440; m += 5) {
      const frame = at(m)
      expect(frame.day).toBeGreaterThanOrEqual(0)
      expect(frame.day).toBeLessThanOrEqual(1)
      peak = Math.max(peak, frame.warmth)
    }
    expect(peak).toBeGreaterThan(0.99)
  }
})

test('date affects preview lighting and nighttime stays continuous at midnight', () => {
  const at = (month: number, hour: number) => fixtureFrame(new Date(2026, month, 21, hour), 0)
  expect(at(5, 6).day).toBeGreaterThan(at(11, 6).day)
  expect(at(5, 23).day).toBe(at(5, 0).day)
})
