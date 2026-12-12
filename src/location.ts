import { invoke } from '@tauri-apps/api/core'

export type Phase = 'permission' | 'finding' | null
type Fix = [number, number]
type Action = 'start' | 'read' | 'cancel'
type Request = (action: Action, id: number) => Promise<Fix | Phase>

export function locationRequest(
  change: (phase: Phase, message: string, fix?: Fix) => void,
  request: Request = (action, id) => invoke('location_request', { action, id }),
) {
  let active: number | undefined
  let deadline = 0
  let poll: ReturnType<typeof setTimeout>
  let timeout: ReturnType<typeof setTimeout>
  function finish(message = '', fix?: Fix) {
    if (active === undefined) return
    const id = active
    active = undefined
    clearTimeout(poll)
    clearTimeout(timeout)
    void request('cancel', id).catch(() => {})
    change(null, message, fix)
  }
  const expire = () => finish('Location timed out. Try again or enter coordinates manually.')
  function resume() {
    if (active !== undefined && Date.now() >= deadline) expire()
  }
  async function check(id: number, action: Action) {
    if (active !== id) return
    try {
      const result = await request(action, id)
      if (active !== id) return
      if (Date.now() >= deadline) return expire()
      if (Array.isArray(result)) return finish('Location found. Save to use it.', result)
      if (!result) return finish('Location unavailable. Enter coordinates manually.')
      change(result, result === 'permission' ? 'Waiting for location permission…' : 'Finding your location…')
      poll = setTimeout(() => void check(id, 'read'), 400)
    } catch (error) {
      if (active === id) finish(typeof error === 'string' ? error : 'Location unavailable. Enter coordinates manually.')
    }
  }
  function start() {
    if (active !== undefined) return
    active = crypto.getRandomValues(new Uint32Array(1))[0] || 1
    deadline = Date.now() + 30_000
    timeout = setTimeout(expire, 30_000)
    change('permission', 'Checking location access…')
    void check(active, 'start')
  }
  return { start, resume, cancel: () => finish() }
}
