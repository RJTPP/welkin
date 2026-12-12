import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { locationRequest } from './location'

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
  task.cancel()
  task.start()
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
