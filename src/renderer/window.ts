import { Compositor } from './compositor'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { defaultSettings, type Settings } from '../settings'
import { loadPaintings } from '../scene/painting'
import { skyAt } from '../scene/time'
import { startMeasurement } from './benchmark'

const benchmark = import.meta.env.VITE_BENCHMARK === '1'

export function attachWindow(canvas: HTMLCanvasElement, onFailure: (reason: string) => void) {
  let renderer: Compositor | undefined
  let settings = defaultSettings
  let preview: Date | undefined
  let powerTimer: number | undefined
  let battery = false
  let powerRequest = 0
  let generation = 0
  let lastSecond = -1
  let sky: ReturnType<typeof skyAt>
  async function checkPower() {
    const request = ++powerRequest
    clearTimeout(powerTimer)
    if (!isTauri() || document.hidden) return
    const id = generation
    const next = await invoke<boolean>('on_battery').catch(() => false)
    if (request !== powerRequest || id !== generation || document.hidden) return
    battery = next
    powerTimer = window.setTimeout(checkPower, 60_000)
  }
  let timer: number | undefined
  let measure: ReturnType<typeof startMeasurement> | undefined
  const started = performance.now()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')

  function redraw() {
    clearTimeout(timer)
    if (!renderer || document.hidden) return
    const now = performance.now()
    const elapsed = now - started
    const still = motion.matches || (benchmark && elapsed >= 9000 && elapsed < 18000)
    const instant = preview ?? new Date()
    const second = Math.floor(instant.getTime() / 1000)
    if (!sky || lastSecond !== second) {
      lastSecond = second
      sky = skyAt(instant, settings)
    }
    renderer.draw({ ...sky, seconds: still ? 0 : now / 1000 })
    measure?.record(performance.now() - now)
    if (still && preview) return
    timer = window.setTimeout(redraw, still ? 60_000 - Date.now() % 60_000 : battery ? 250 : 67)
  }

  function resize() {
    const scale = Math.min(window.devicePixelRatio, 2)
    const w = Math.max(1, Math.round(canvas.clientWidth * scale))
    const h = Math.max(1, Math.round(canvas.clientHeight * scale))
    if (canvas.width === w && canvas.height === h) return
    canvas.width = w
    canvas.height = h
    redraw()
  }

  async function initialize() {
    const id = ++generation
    try {
      const paintings = await loadPaintings()
      if (id !== generation) return
      resize()
      renderer = new Compositor(canvas, paintings)
      void checkPower()
      if (benchmark) measure = startMeasurement(canvas, renderer.textureBytes)
      onFailure('')
      redraw()
    } catch (err) {
      if (id !== generation) return
      console.error(err)
      measure?.report('unavailable')
      onFailure('WebGL 2 unavailable. Showing the sunset painting.')
    }
  }

  function lost(event: Event) {
    event.preventDefault()
    generation++
    clearTimeout(powerTimer)
    clearTimeout(timer)
    renderer = undefined
    onFailure('Waiting for graphics to recover…')
  }

  function visibility() {
    void checkPower()
    measure?.report(document.hidden ? 'hidden' : 'visible')
    redraw()
  }

  const size = new ResizeObserver(resize)
  size.observe(canvas)
  window.addEventListener('resize', resize)
  motion.addEventListener('change', redraw)
  document.addEventListener('visibilitychange', visibility)
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', initialize)
  initialize()

  const probes: number[] = []
  if (benchmark) {
    probes.push(window.setTimeout(() => {
      measure?.report('end-animated')
      redraw()
    }, Math.max(0, started + 9001 - performance.now())))
    probes.push(window.setTimeout(() => {
      measure?.report('end-static')
      redraw()
    }, Math.max(0, started + 18001 - performance.now())))
    probes.push(window.setTimeout(() => measure?.report('end-restored'), 42000))
  }

  return {
    configure(next: Settings) {
      settings = next
      lastSecond = NaN
      redraw()
    },
    preview(date?: Date) { preview = date; redraw() },
    dispose() {
      generation++
      clearTimeout(powerTimer)
      clearTimeout(timer)
      probes.forEach(id => clearTimeout(id))
      size.disconnect()
      motion.removeEventListener('change', redraw)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', initialize)
      renderer?.dispose()
    },
  }
}
