import { afterEach, expect, test, vi } from 'vitest'
import { attachWindow } from './window'

const { draw, dispose } = vi.hoisted(() => ({ draw: vi.fn(), dispose: vi.fn() }))
vi.mock('./compositor', () => ({
  Compositor: class {
    draw(sky: object, seconds: number) { draw({ ...sky, seconds }) }
    dispose = dispose
  },
}))
vi.mock('../scene/painting', () => ({ loadPaintings: async () => ({}) }))
vi.mock('../scene/time', () => ({ skyAt: (date: Date) => ({ date }) }))

const active = { battery: false, idle: false, occluded: false }

async function setup(reduced = false, invoke?: () => Promise<typeof active>) {
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout'] })
  vi.stubGlobal('isTauri', !!invoke)
  vi.setSystemTime(new Date('2026-04-21T12:00:00Z'))
  const motion = Object.assign(new EventTarget(), { matches: reduced })
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 480, clientHeight: 320,
  }) as HTMLCanvasElement
  vi.stubGlobal('matchMedia', () => motion)
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout, devicePixelRatio: 2, __TAURI_INTERNALS__: { invoke } }))
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const failure = vi.fn()
  const scene = attachWindow(canvas, failure)
  await Promise.resolve()
  return { scene, doc, canvas, failure, motion }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

test('ambient drawing stops when hidden, catches up on restore and stops on teardown', async () => {
  const { scene, doc, canvas } = await setup()
  expect([canvas.width, canvas.height]).toEqual([960, 640])
  vi.advanceTimersByTime(1000)
  expect(draw).toHaveBeenCalledTimes(15)
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  vi.advanceTimersByTime(3600000)
  expect(draw).toHaveBeenCalledTimes(15)
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({ date: new Date('2026-04-21T13:00:01Z') }))
  scene.dispose()
  expect(vi.getTimerCount()).toBe(0)
  expect(dispose).toHaveBeenCalledOnce()
})

test('reduced motion updates once a minute and a fixed preview draws only on changes', async () => {
  const { scene } = await setup(true)
  vi.advanceTimersByTime(60000)
  expect(draw).toHaveBeenCalledTimes(2)
  scene.preview(new Date(0))
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({ date: new Date(0) }))
  expect(vi.getTimerCount()).toBe(0)
  scene.dispose()
})

test('context loss pauses drawing until resources can be recreated', async () => {
  const { scene, canvas, failure } = await setup()
  const loss = new Event('webglcontextlost', { cancelable: true })
  canvas.dispatchEvent(loss)
  expect(loss.defaultPrevented).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  await Promise.resolve()
  expect(draw).toHaveBeenCalledTimes(2)
  expect(failure).toHaveBeenLastCalledWith('')
  scene.dispose()
})

test('only the latest battery result controls scheduling after hide and restore', async () => {
  const replies: Array<(state: typeof active) => void> = []
  const invoke = vi.fn(() => new Promise<typeof active>(resolve => replies.push(resolve)))
  const { scene, doc } = await setup(false, invoke)
  expect(replies).toHaveLength(1)
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  replies[1]({ ...active, battery: true })
  replies[0](active)
  await vi.advanceTimersByTimeAsync(1000)
  expect(draw).toHaveBeenCalledTimes(6)
  scene.dispose()
  expect(vi.getTimerCount()).toBe(0)
})

test('motion plays independently of time, loops and freezes exactly where requested', async () => {
  const { scene } = await setup()
  const midnight = new Date('2026-06-30T00:00:00Z')
  scene.preview(midnight, 599.9)
  vi.advanceTimersByTime(6000)
  expect(scene.motionSeconds()).toBe(599.9)
  expect(vi.getTimerCount()).toBe(0)
  scene.preview(midnight)
  vi.advanceTimersByTime(134)
  expect(scene.motionSeconds()).toBeCloseTo(.034)
  scene.preview(new Date(0))
  vi.advanceTimersByTime(67)
  expect(draw).toHaveBeenLastCalledWith({ date: new Date(0), seconds: expect.closeTo(.101) })
  scene.preview(midnight, 0)
  expect(draw).toHaveBeenLastCalledWith({ date: midnight, seconds: 0 })
  scene.dispose()
})

test('live Reduce Motion freezes in place while the light keeps minute updates', async () => {
  const { scene, motion } = await setup()
  vi.advanceTimersByTime(500)
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  const seconds = scene.motionSeconds()
  expect(seconds).toBeGreaterThan(0)
  draw.mockClear()
  vi.advanceTimersByTime(120000)
  expect(draw).toHaveBeenCalledTimes(2)
  expect(draw).toHaveBeenLastCalledWith({ date: new Date('2026-04-21T12:02Z'), seconds })
  motion.matches = false
  motion.dispatchEvent(new Event('change'))
  expect(scene.motionSeconds()).toBe(seconds)
  vi.advanceTimersByTime(67)
  expect(scene.motionSeconds()).toBeCloseTo(seconds + .067)
  expect(vi.getTimerCount()).toBe(1)
  scene.dispose()
})

test('idle freezes decoration and occlusion stops draws until the next visible sample', async () => {
  let snapshot = active
  const { scene } = await setup(false, async () => snapshot)
  await vi.advanceTimersByTimeAsync(1000)
  snapshot = { ...active, idle: true }
  await vi.advanceTimersByTimeAsync(14000)
  const seconds = scene.motionSeconds()
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(45000)
  expect(draw).toHaveBeenCalledExactlyOnceWith({ date: new Date('2026-04-21T12:01Z'), seconds })
  snapshot = { ...active, occluded: true }
  await vi.advanceTimersByTimeAsync(60000)
  expect(draw).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(1)
  snapshot = { ...active, battery: true }
  await vi.advanceTimersByTimeAsync(3000)
  expect(draw).toHaveBeenLastCalledWith({ date: new Date('2026-04-21T12:02:03Z'), seconds })
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(1000)
  expect(draw).toHaveBeenCalledTimes(4)
  expect(scene.motionSeconds()).toBeCloseTo(seconds + 1)
  scene.dispose()
  expect(vi.getTimerCount()).toBe(0)
})

test('a long suspension samples the new wall clock without replaying motion', async () => {
  const { scene } = await setup()
  vi.advanceTimersByTime(134)
  const seconds = scene.motionSeconds()
  vi.setSystemTime(new Date('2026-04-22T03:00Z'))
  const now = vi.spyOn(performance, 'now').mockReturnValue(54_000_000)
  draw.mockClear()
  vi.advanceTimersByTime(67)
  expect(draw).toHaveBeenCalledExactlyOnceWith({ date: new Date('2026-04-22T03:00:00.067Z'), seconds })
  now.mockRestore()
  window.dispatchEvent(new Event('pageshow'))
  expect(scene.motionSeconds()).toBe(seconds)
  expect(vi.getTimerCount()).toBe(1)
  scene.dispose()
})

test('interrupted native checks cannot resume lost contexts or disposed windows', async () => {
  const replies: Array<(state: typeof active) => void> = []
  const { scene, canvas } = await setup(false, () => new Promise(resolve => replies.push(resolve)))
  vi.advanceTimersByTime(134)
  const seconds = scene.motionSeconds()
  for (let i = 0; i < 3; i++) {
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    replies[i]({ ...active, occluded: true })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(vi.getTimerCount()).toBe(0)
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    await Promise.resolve()
    expect(scene.motionSeconds()).toBe(seconds)
    expect(vi.getTimerCount()).toBe(1)
  }
  scene.dispose()
  replies[3](active)
  await vi.advanceTimersByTimeAsync(1000)
  expect(vi.getTimerCount()).toBe(0)
})

test('power changes replace the pending timer and a failed probe can recover', async () => {
  const invoke = vi.fn().mockResolvedValueOnce(active)
    .mockResolvedValueOnce({ ...active, battery: true })
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue(active)
  const { scene } = await setup(false, invoke)
  await vi.advanceTimersByTimeAsync(15000)
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(14999)
  expect(draw).toHaveBeenCalledTimes(59)
  await vi.advanceTimersByTimeAsync(1)
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(1000)
  expect(draw).toHaveBeenCalledTimes(14)
  expect(vi.getTimerCount()).toBe(2)
  scene.dispose()
})

test.each([true, false])('a full motion cycle keeps elapsed time on battery=%s', async battery => {
  const { scene } = await setup(false, async () => ({ ...active, battery }))
  const interval = battery ? 250 : 67
  const elapsed = 600_300
  await vi.advanceTimersByTimeAsync(elapsed)
  const ticks = Math.floor(elapsed / interval)
  expect(draw).toHaveBeenCalledTimes(ticks + 1)
  expect(scene.motionSeconds()).toBeCloseTo(ticks * interval / 1000 - 600)
  scene.dispose()
})

test.each(['native', 'draw'])('wake refreshes stale power when %s runs first', async first => {
  const replies: Array<(state: typeof active) => void> = []
  const { scene } = await setup(false, () => new Promise(resolve => replies.push(resolve)))
  replies[0](active)
  await vi.advanceTimersByTimeAsync(15_000)
  expect(replies).toHaveLength(2)
  const seconds = scene.motionSeconds()
  draw.mockClear()
  // No lifecycle event and the monotonic clock stood still during sleep.
  vi.setSystemTime(new Date('2026-04-21T16:00:15Z'))
  if (first === 'native') {
    replies[1]({ ...active, occluded: true })
    await vi.advanceTimersByTimeAsync(0)
  }
  await vi.advanceTimersByTimeAsync(8)
  expect(draw).toHaveBeenCalledExactlyOnceWith({ date: new Date('2026-04-21T16:00:15.008Z'), seconds })
  expect(replies).toHaveLength(3)
  replies[2]({ ...active, battery: true })
  if (first === 'draw') replies[1](active)
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(1000)
  expect(draw).toHaveBeenCalledTimes(4)
  expect(vi.getTimerCount()).toBe(2)
  scene.dispose()
})
