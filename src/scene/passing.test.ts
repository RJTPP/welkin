import { expect, test } from 'vitest'
import { eligible, PassingDetails } from './passing'

const noon = { elevation: 60, morning: 0 }
test.each([480, 750, 1200])('first and subsequent quiet intervals last %i active seconds', gap => {
  let draws = 0
  const events = new PassingDetails(() => draws++ % 2 ? 0 : (gap - 480) / 720)
  expect(events.advance(0, true, noon)).toBeUndefined()
  for (let i = 0; i < 2; i++) {
    expect(events.advance(gap - 1, true, noon)).toBeUndefined()
    expect(events.advance(1, true, noon)).toEqual({ kind: 'birds', progress: 0 })
    expect(events.advance(7, true, noon)?.progress).toBe(.5)
    expect(events.advance(7, true, noon)).toBeUndefined()
  }
})

test('quiet time survives a pause, while an interrupted or disabled flock is discarded', () => {
  const events = new PassingDetails(() => 0)
  events.advance(0, true, noon)
  events.advance(470, true, noon)
  events.interrupt()
  expect(events.advance(10, true, noon)?.kind).toBe('birds')
  events.interrupt()
  expect(events.advance(479, true, noon)).toBeUndefined()
  expect(events.advance(1, true, noon)?.kind).toBe('birds')
  expect(events.advance(1, false, noon)).toBeUndefined()
  expect(events.advance(0, true, noon)).toBeUndefined()
  expect(events.advance(479, true, noon)).toBeUndefined()
})

test('darkness excludes birds and invalidates a flight after a clock change', () => {
  const events = new PassingDetails(() => 0)
  events.advance(0, true, noon)
  expect(events.advance(480, true, noon)?.kind).toBe('birds')
  expect(events.advance(1, true, { elevation: -2, morning: 0 })).toBeUndefined()
})

test('a twilight drive yields to a dark sky', () => {
  const events = new PassingDetails(() => .99)
  events.advance(0, true, noon)
  expect(events.advance(1200, true, { elevation: 3, morning: 0 })?.kind).toBe('traffic')
  const midnight = { elevation: -30, morning: 0 }
  expect(events.advance(1, true, midnight)).toBeUndefined()
  expect(events.advance(1200, true, midnight)?.kind).toBe('meteor')
})

test.each([113, 7919])('eight hours of quiet gaps with seed %i', seed => {
  const events = new PassingDetails(() => (seed = seed * 16807 % 2147483647) / 2147483647)
  let lastEnd = 0, count = 0, active = false
  for (let t = 0; t < 8 * 3600; t++) {
    const light = { elevation: 30 * Math.cos(t / 2400), morning: 1 }
    const event = events.advance(1, true, light)
    if (event) {
      expect(eligible(event.kind, light)).toBe(true)
      if (!active) {
        expect(t - lastEnd).toBeGreaterThanOrEqual(480)
        expect(t - lastEnd).toBeLessThanOrEqual(1200)
        expect(event.progress).toBe(0)
        count++
      }
    } else if (active) lastEnd = t
    active = !!event
  }
  expect(count).toBeGreaterThan(20)
})

test.each([
  [-12.01, false, false, true], [-12, false, true, false], [-11.99, false, true, false],
  [-.01, false, true, false], [0, false, true, false], [.01, true, true, false],
  [6.99, true, true, false], [7, true, false, false], [7.01, true, false, false],
] as const)('eligibility at %s degrees', (elevation, birds, traffic, meteor) => {
  const light = { elevation, morning: 0 }
  expect(eligible('birds', light)).toBe(birds)
  expect(eligible('traffic', light)).toBe(traffic)
  expect(eligible('meteor', light)).toBe(meteor)
  expect(eligible('steam', light)).toBe(true)
})

test('morning gives steam an extra chance', () => {
  const choose = (morning: number) => {
    const events = new PassingDetails(() => .4)
    const light = { elevation: 20, morning }
    events.advance(0, true, light)
    return events.advance(1200, true, light)?.kind
  }
  expect(choose(.5)).toBe('birds')
  expect(choose(.51)).toBe('steam')
})
