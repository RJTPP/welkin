import { afterEach, expect, test, vi } from 'vitest'
import { attachWindow } from './window'

const { draw, dispose } = vi.hoisted(() => ({ draw: vi.fn(), dispose: vi.fn() }))
vi.mock('./compositor', () => ({
  Compositor: class {
    draw = draw
    dispose = dispose
  },
}))
vi.mock('../scene/painting', () => ({ loadPaintings: async () => ({}) }))
vi.mock('../scene/time', () => ({ skyAt: (date: Date) => ({ date }) }))

async function setup(reduced = false, invoke?: () => Promise<boolean>) {
  vi.useFakeTimers()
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
  return { scene, doc, canvas, failure }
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
  const replies: Array<(onBattery: boolean) => void> = []
  const invoke = vi.fn(() => new Promise<boolean>(resolve => replies.push(resolve)))
  const { scene, doc } = await setup(false, invoke)
  expect(replies).toHaveLength(1)
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  replies[1](true)
  replies[0](false)
  await vi.advanceTimersByTimeAsync(1000)
  expect(draw).toHaveBeenCalledTimes(6)
  scene.dispose()
  expect(vi.getTimerCount()).toBe(0)
})
