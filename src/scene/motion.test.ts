import { expect, test } from 'vitest'
import { LOOP_SECONDS, motionAt } from './motion'

test('both cloud samples stay inside their paint across the entire aperture', () => {
  // Maximum sky y in the 1536 × 1024 material map is 630. Account for
  // filtering just beyond the ridge as well as both horizontal margins.
  const bottom = 631 / 1024
  for (let s = 0; s < LOOP_SECONDS; s++) {
    const { bankX, bankY, wispsX, wispsY } = motionAt(s)
    expect(Math.min(bankX, bankY, wispsX, wispsY)).toBeGreaterThanOrEqual(0)
    expect(Math.max(bankX + .84, bankY + bottom * 1.43,
      wispsX + .76, wispsY + bottom * 1.36)).toBeLessThan(1)
  }
})

test('groups reverse at different times and meet smoothly at the loop boundary', () => {
  const origin = motionAt(0)
  expect(motionAt(LOOP_SECONDS)).toEqual(origin)
  const quarter = motionAt(LOOP_SECONDS / 4)
  expect(quarter.bankX).toBeGreaterThan(origin.bankX)
  expect(quarter.wispsX).toBeCloseTo(origin.wispsX)
  expect(motionAt(LOOP_SECONDS / 8).wispsX).toBeGreaterThan(quarter.wispsX)
  const before = motionAt(LOOP_SECONDS - .25)
  const after = motionAt(.25)
  for (const key of ['bankX', 'bankY', 'wispsX', 'wispsY'] as const) {
    expect(origin[key] - before[key]).toBeCloseTo(after[key] - origin[key], 6)
  }
})
