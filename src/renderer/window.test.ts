import { defaultSettings } from '../settings'
import { afterEach, expect, test, vi } from 'vitest'
import { attachWindow } from './window'

const { draw, dispose, setPainting, loadPainting } = vi.hoisted(() => ({ draw: vi.fn(), dispose: vi.fn(), setPainting: vi.fn(), loadPainting: vi.fn(async () => ({})) }))
vi.mock('./compositor', () => ({
  Compositor: class {
    draw(sky: { date: Date }, seconds: number, passage: unknown, particleTime?: number, holidays: string[] = []) {
      draw({ date: sky.date, seconds, ...(holidays.length ? { holidays } : {}), ...(passage ? { passage } : {}), ...(particleTime == null ? {} : { particleTime }) })
    }
    setPainting = setPainting
    dispose = dispose
  },
}))
vi.mock('../scene/painting', () => ({ loadPainting, loadPaintings: async () => ({}) }))
vi.mock('../scene/time', () => ({ skyAt: (date: Date) => ({ date, elevation: 60 }) }))

const active = { battery: false, idle: false, occluded: false }

async function setup(reduced = false, invoke?: () => Promise<typeof active>, start = '2026-04-21T12:00:00Z') {
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout'] })
  vi.stubGlobal('isTauri', !!invoke)
  vi.setSystemTime(new Date(start))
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
  // The failed probe keeps battery cadence until a successful update.
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(1000)
  expect(draw).toHaveBeenCalledTimes(4)
  await vi.advanceTimersByTimeAsync(14_000)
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

test('a failed clock probe keeps a covered scene still until a real reveal', async () => {
  const invoke = vi.fn().mockResolvedValueOnce({ ...active, occluded: true })
    .mockRejectedValue(new Error('unavailable'))
  const { scene, doc } = await setup(false, invoke)
  await vi.advanceTimersByTimeAsync(0)
  draw.mockClear()
  scene.ambientChanged(true)
  await vi.advanceTimersByTimeAsync(15_000)
  expect(draw).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(1)
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(67)
  expect(draw).toHaveBeenCalledTimes(2)
  scene.dispose()
})

test('Mac visibility hints supersede a late sample without restarting covered work', async () => {
  const replies: Array<(state: typeof active) => void> = []
  const { scene } = await setup(false, () => new Promise(resolve => replies.push(resolve)))
  scene.ambientChanged(false)
  replies[1]({ ...active, occluded: true })
  replies[0](active)
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(1500)
  expect(draw).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(1)
  scene.ambientChanged(false)
  replies[2]({ ...active, battery: true })
  await vi.advanceTimersByTimeAsync(500)
  expect(draw).toHaveBeenCalledTimes(3)
  expect(scene.motionSeconds()).toBeCloseTo(.5)
  expect(vi.getTimerCount()).toBe(2)
  scene.dispose()
})

test.each(['idle', 'reduced', 'active'])('clock hints refresh a %s scene immediately after wake', async mode => {
  const invoke = vi.fn(async () => ({ ...active, idle: mode === 'idle' }))
  const { scene, doc } = await setup(mode === 'reduced', invoke)
  await vi.advanceTimersByTimeAsync(268)
  const seconds = scene.motionSeconds()
  draw.mockClear()
  vi.setSystemTime(new Date('2026-04-21T18:32:42Z'))
  scene.ambientChanged(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(draw).toHaveBeenCalledExactlyOnceWith({ date: new Date('2026-04-21T18:32:42Z'), seconds })
  // The zone may change even though the second is unchanged.
  vi.advanceTimersByTime(1)
  scene.ambientChanged(true)
  expect(draw).toHaveBeenLastCalledWith({ date: new Date('2026-04-21T18:32:42.001Z'), seconds })
  await vi.advanceTimersByTimeAsync(0)
  expect(vi.getTimerCount()).toBe(2)

  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  draw.mockClear()
  invoke.mockClear()
  scene.ambientChanged(true)
  scene.ambientChanged(false)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(draw).not.toHaveBeenCalled()
  expect(invoke).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
  scene.dispose()
})

test('a simulated workday keeps one schedule through repeated hides, resizes and context loss', async () => {
  let state = { ...active, idle: true }
  const { scene, doc, canvas } = await setup(false, async () => state)
  await vi.advanceTimersByTimeAsync(0)
  for (let cycle = 0; cycle < 24; cycle++) {
    draw.mockClear()
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(draw).toHaveBeenCalledTimes(10)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(canvas, 'clientWidth', { value: cycle % 2 ? 240 : 480, configurable: true })
    Object.defineProperty(canvas, 'clientHeight', { value: cycle % 2 ? 160 : 320, configurable: true })
    window.dispatchEvent(new Event('resize'))
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(vi.getTimerCount()).toBe(0)
    expect(draw).toHaveBeenCalledTimes(10)
    doc.hidden = false
    doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(draw).toHaveBeenCalledTimes(11)
    expect(draw).toHaveBeenLastCalledWith({ date: new Date(), seconds: 0 })
    expect(vi.getTimerCount()).toBe(2)
  }
  state = { ...active, battery: true }
  scene.ambientChanged(false)
  draw.mockClear()
  await vi.advanceTimersByTimeAsync(1000)
  expect(draw).toHaveBeenCalledTimes(5)
  expect(scene.motionSeconds()).toBeCloseTo(1)
  scene.dispose()
  expect(vi.getTimerCount()).toBe(0)
})

test('motion preference pauses decoration and can be reversed', async () => {
  const { scene } = await setup()
  scene.configure({ ...defaultSettings, motion: false })
  const count = draw.mock.calls.length
  vi.advanceTimersByTime(5000)
  expect(draw).toHaveBeenCalledTimes(count)
  scene.configure(defaultSettings)
  vi.advanceTimersByTime(1000)
  expect(draw.mock.calls.length).toBeGreaterThan(count + 5)
  scene.dispose()
})

test('preview, apply and discard cycles keep one schedule and never wake a hidden window', async () => {
  const probe = vi.fn(async () => active)
  const { scene, doc, motion } = await setup(false, probe)
  await vi.advanceTimersByTimeAsync(0)
  for (let cycle = 0; cycle < 50; cycle++) {
    const applied = { ...defaultSettings, motion: cycle % 2 === 0 }
    scene.configure(applied)
    scene.configure({ ...applied, opacity: 50, motion: !applied.motion })
    scene.configure(applied)
    expect(vi.getTimerCount()).toBe(2)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    draw.mockClear()
    probe.mockClear()
    scene.configure(defaultSettings)
    scene.configure(applied)
    motion.dispatchEvent(new Event('change'))
    scene.ambientChanged(true)
    await vi.advanceTimersByTimeAsync(65_000)
    expect(vi.getTimerCount()).toBe(0)
    expect(probe).not.toHaveBeenCalled()
    expect(draw).not.toHaveBeenCalled()
    doc.hidden = false
    doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(draw).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ date: new Date() }))
    expect(probe).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(2)
  }
  scene.dispose()
  expect(vi.getTimerCount()).toBe(0)
})

test('a hidden window interrupts the flock without skipping the quiet interval', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  try {
    const { scene, doc } = await setup()
    scene.configure({ ...defaultSettings, passing: true })
    vi.advanceTimersByTime(481000)
    expect(draw.mock.lastCall?.[0].passage.kind).toBe('birds')
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(3600000)
    doc.hidden = false
    doc.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(1000)
    expect(draw.mock.lastCall?.[0].passage).toBeUndefined()
    scene.dispose()
  } finally {
    vi.restoreAllMocks()
  }
})

test('turning details off even while hidden resets a nearly complete wait', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  try {
    const { scene, doc } = await setup()
    const enabled = { ...defaultSettings, passing: true }
    scene.configure(enabled)
    vi.advanceTimersByTime(479000)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    scene.configure({ ...enabled, passing: false })
    scene.configure(enabled)
    doc.hidden = false
    doc.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(2000)
    expect(draw.mock.lastCall?.[0].passage).toBeUndefined()
    scene.dispose()
  } finally {
    vi.restoreAllMocks()
  }
})

test('only the last painting can replace the scene and a failed decode uses Original', async () => {
  const { scene } = await setup(true)
  let resolve!: (image: object) => void
  loadPainting.mockImplementationOnce(() => new Promise(r => { resolve = r }))
  scene.configure({ ...defaultSettings, season: 'spring' })
  scene.configure({ ...defaultSettings, season: 'summer' })
  resolve({})
  await vi.advanceTimersByTimeAsync(0)
  expect(setPainting).toHaveBeenLastCalledWith('summer')
  loadPainting.mockRejectedValueOnce(new Error('decode failed'))
  scene.configure({ ...defaultSettings, season: 'winter' })
  await vi.advanceTimersByTimeAsync(0)
  expect(setPainting).toHaveBeenLastCalledWith('original')
  scene.dispose()
})

test('a still scene changes at local midnight and respects a zone change on wake', async () => {
  const { scene } = await setup(true)
  vi.setSystemTime(new Date('2026-02-28T16:59:00Z'))
  scene.configure({ ...defaultSettings, timeZone: 'Asia/Bangkok', sunrise: '22:00', sunset: '04:00' })
  await vi.advanceTimersByTimeAsync(0)
  expect(setPainting).toHaveBeenLastCalledWith('winter', {})
  await vi.advanceTimersByTimeAsync(60000)
  expect(setPainting).toHaveBeenLastCalledWith('spring', {})
  scene.configure({ ...defaultSettings, timeZone: 'UTC' })
  await vi.advanceTimersByTimeAsync(0)
  expect(setPainting).toHaveBeenLastCalledWith('winter', {})
  scene.dispose()
})

test('a superseded decode cannot install a hidden preview on reveal', async () => {
  const { scene, doc } = await setup(true)
  let resolve!: (image: object) => void
  loadPainting.mockImplementationOnce(() => new Promise(r => { resolve = r }))
  scene.configure({ ...defaultSettings, season: 'summer' })
  scene.configure({ ...defaultSettings, season: 'spring' })
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  scene.configure({ ...defaultSettings, season: 'winter' })
  resolve({})
  await vi.advanceTimersByTimeAsync(0)
  expect(setPainting).toHaveBeenLastCalledWith('summer')
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  expect(setPainting).toHaveBeenLastCalledWith('summer')
  await vi.advanceTimersByTimeAsync(0)
  expect(setPainting).toHaveBeenLastCalledWith('winter', {})
  scene.dispose()
})

test('particles follow active time, independent of the passing toggle and daylight clock', async () => {
  const { scene, motion } = await setup()
  scene.configure({ ...defaultSettings, season: 'winter' })
  vi.advanceTimersByTime(670)
  expect(draw.mock.lastCall?.[0].particleTime).toBeCloseTo(.67)
  scene.configure({ ...defaultSettings, particles: false, passing: true })
  expect(draw.mock.lastCall?.[0].particleTime).toBeUndefined()
  scene.configure({ ...defaultSettings, season: 'original' })
  expect(draw.mock.lastCall?.[0].particleTime).toBeUndefined()
  scene.configure(defaultSettings)
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  expect(draw.mock.lastCall?.[0].particleTime).toBeUndefined()
  scene.dispose()
})

test.each(['original', 'automatic'] as const)('still room tracks local holidays across sleep on %s', async season => {
  const { scene } = await setup(true)
  const settings = { ...defaultSettings, season, motion: false, christmas: true, lunarNewYear: true,
    hemisphere: 'south' as const, timeZone: 'Asia/Bangkok' }
  for (const [start, end, name] of [
    ['2026-12-19', '2026-12-26', 'christmas'],
    ['2027-02-02', '2027-02-09', 'lunarNewYear'],
  ]) {
    vi.setSystemTime(new Date(start + 'T16:59:00Z'))
    scene.configure(settings)
    expect(draw.mock.lastCall?.[0].holidays).toBeUndefined()
    vi.advanceTimersByTime(60000)
    expect(draw.mock.lastCall?.[0].holidays).toEqual([name])
    vi.setSystemTime(new Date(end + 'T17:00:00Z'))
    scene.ambientChanged(true)
    expect(draw.mock.lastCall?.[0].holidays).toBeUndefined()
  }
  scene.dispose()
})

test('a holiday first frame waits for saved choices before decorating', async () => {
  const { scene } = await setup(true, undefined, '2026-12-24T12:00:00Z')
  expect(draw).toHaveBeenCalledOnce()
  expect(draw.mock.lastCall?.[0].holidays).toBeUndefined()
  scene.configure({ ...defaultSettings, christmas: false })
  expect(draw.mock.lastCall?.[0].holidays).toBeUndefined()
  scene.configure(defaultSettings)
  expect(draw.mock.lastCall?.[0].holidays).toEqual(['christmas'])
  scene.dispose()
})
