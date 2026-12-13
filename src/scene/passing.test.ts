import { expect, test } from 'vitest'
import { PassingDetails } from './passing'

const noon = { elevation: 60 }
test.each([480, 750, 1200])('first and subsequent quiet intervals last %i active seconds', gap => {
  const events = new PassingDetails(() => (gap - 480) / 720)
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
  expect(events.advance(480, true, { elevation: -15 })).toBeUndefined()
  expect(events.advance(1, true, noon)).toBeUndefined()
  expect(events.advance(479, true, noon)?.kind).toBe('birds')
  expect(events.advance(1, true, { elevation: -2 })).toBeUndefined()
})
