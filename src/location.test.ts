import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { locationRequest as create } from './location'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

it.each(['permission','finding','stalled'] as const)('recovers after %s timeout', async phase => {
  const change = vi.fn()
  const task = locationRequest(change, async action => {
    if (action === 'cancel') return null
    if (phase === 'stalled') return new Promise<never>(() => {})
    return phase
  })
  task.start()
  await vi.advanceTimersByTimeAsync(30000)
  expect(change).toHaveBeenLastCalledWith(null, expect.stringMatching(/timed out/), undefined)
  expect(vi.getTimerCount()).toBe(0)
})

it('ignores cancelled success and failure across retries', async () => {
  const old = deferred<[number,number]>()
  const failed = deferred<never>()
  const change = vi.fn()
  const queue = [old.promise, failed.promise, Promise.resolve([0,0] as [number,number])]
  const task = locationRequest(change, async action => action === 'cancel' ? null : queue.shift()!)
  task.start()
  task.start()
  await vi.advanceTimersByTimeAsync(0)
  task.cancel()
  task.start()
  await vi.advanceTimersByTimeAsync(0)
  task.cancel()
  task.start()
  await vi.advanceTimersByTimeAsync(0)
  old.resolve([10,20])
  failed.reject('error')
  await vi.advanceTimersByTimeAsync(0)
  expect(change).toHaveBeenLastCalledWith(null, expect.any(String), [0,0])
})

it('recovers on wake and reports permission failures', async () => {
  const change = vi.fn()
  const task = locationRequest(change, async () => { throw 'denied' })
  task.start()
  vi.setSystemTime(Date.now() + 31000)
  task.resume()
  expect(change).toHaveBeenLastCalledWith(null, expect.stringMatching(/timed out/), undefined)
  task.start()
  await vi.advanceTimersByTimeAsync(0)
  expect(change).toHaveBeenLastCalledWith(null, 'denied', undefined)
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((ok, fail) => { resolve = ok; reject = fail })
  return { promise, resolve, reject }
}

it('abandons an overdue request before polling on wake', async () => {
  const change = vi.fn()
  const task = locationRequest(change, async action =>
    action === 'read' ? new Promise<never>(() => {}) : 'permission')
  task.start()
  await vi.advanceTimersByTimeAsync(0)
  vi.setSystemTime(Date.now() + 31000)
  await vi.advanceTimersByTimeAsync(400)
  expect(change).toHaveBeenLastCalledWith(null, expect.stringMatching(/timed out/), undefined)
})

function locationRequest(change: Parameters<typeof create>[0], request: Parameters<typeof create>[1]) {
  let id = 0
  return create(change, request, async () => ++id)
}

it('cannot initiate a cancelled request after delayed token allocation', async () => {
  const request = vi.fn()
  const task = create(vi.fn(), request, async () => 1)
  task.start()
  task.cancel()
  await vi.advanceTimersByTimeAsync(0)
  expect(request).not.toHaveBeenCalled()
})

it('releases all location timers across repeated Settings sessions', async () => {
  const cancelled: number[] = []
  const change = vi.fn()
  let token = 0
  for (let cycle = 0; cycle < 100; cycle++) {
    const task = create(change, async (action,id) => {
      if (action === 'cancel') cancelled.push(id)
      return action === 'start' ? 'permission' : 'finding'
    }, async () => ++token)
    task.start()
    await vi.advanceTimersByTimeAsync(500)
    task.cancel()
    task.cancel()
    expect(vi.getTimerCount()).toBe(0)
  }
  change.mockClear()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(change).not.toHaveBeenCalled()
  expect(cancelled).toEqual(Array.from({length: 100}, (_,i) => i + 1))
})
