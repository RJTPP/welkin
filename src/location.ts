import { invoke } from '@tauri-apps/api/core'

export type Phase = 'permission' | 'finding' | null
type Fix = [number, number]
type Action = 'start' | 'read' | 'cancel'
type Request = (action: Action, id: number) => Promise<Fix | Phase>

export function locationRequest(
  change: (phase: Phase, message: string, fix?: Fix) => void,
  request: Request = (action, id) => invoke('location_request', { action, id }),
  reserve = (): Promise<number> => invoke('location_token'),
) {
  let active: { id?: number } | undefined
  let deadline = 0
  let poll: ReturnType<typeof setTimeout>
  let timeout: ReturnType<typeof setTimeout>
  function finish(message = '', fix?: Fix) {
    if (active === undefined) return
    const id = active.id
    active = undefined
    clearTimeout(poll)
    clearTimeout(timeout)
    if (id) void request('cancel', id).catch(() => {})
    change(null, message, fix)
  }
  const expire = () => finish('Location timed out. Try again or enter coordinates manually.')
  function resume() {
    if (active !== undefined && Date.now() >= deadline) expire()
  }
  async function check(id: number, action: Action) {
    if (active?.id !== id) return
    if (Date.now() >= deadline) return expire()
    try {
      const result = await request(action, id)
      if (active?.id !== id) return
      if (Date.now() >= deadline) return expire()
      if (Array.isArray(result)) return finish('Approximate location found. Apply or save to use it.', result)
      if (!result) return finish('Location unavailable. Enter coordinates manually.')
      change(result, result === 'permission' ? 'Waiting for location permission…' : 'Finding your location…')
      poll = setTimeout(() => void check(id, 'read'), 400)
    } catch (error) {
      if (active?.id === id) finish(typeof error === 'string' ? error : 'Location unavailable. Enter coordinates manually.')
    }
  }
  function start() {
    if (active !== undefined) return
    const attempt = {}
    active = attempt
    deadline = Date.now() + 30_000
    timeout = setTimeout(expire, 30_000)
    change('permission', 'Checking location access…')
    void reserve().then(id => {
      if (active !== attempt) return
      active.id = id
      void check(id, 'start')
    }).catch(() => {
      if (active === attempt) finish('Location unavailable. Enter coordinates manually.')
    })
  }
  return { start, resume, cancel: () => finish() }
}
