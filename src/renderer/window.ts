import { Compositor } from './compositor'
import { fixtureFrame, fixtureLayers } from '../scene/fixture'
import { startMeasurement } from './benchmark'

const benchmark = import.meta.env.VITE_BENCHMARK === '1'

export function attachWindow(canvas: HTMLCanvasElement, onFailure: (reason: string) => void) {
  let renderer: Compositor | undefined
  let preview: Date | undefined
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
    renderer.draw(fixtureFrame(preview ?? new Date(), still ? 0 : now / 1000))
    measure?.record(performance.now() - now)
    if (still && preview) return
    timer = window.setTimeout(redraw, still ? 60_000 - Date.now() % 60_000 : 67)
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

  function initialize() {
    try {
      resize()
      const layers = fixtureLayers()
      try {
        renderer = new Compositor(canvas, layers)
      } finally {
        // WebKit can retain canvas backing stores past the upload. The
        // deterministic workload is regenerated if the context returns.
        for (const { source, mask } of layers) {
          source.width = 0
          if (mask) mask.width = 0
        }
      }
      if (benchmark) measure = startMeasurement(canvas, renderer.textureBytes)
      onFailure('')
      redraw()
    } catch (err) {
      console.error(err)
      measure?.report('unavailable')
      onFailure('WebGL 2 unavailable. Showing a still sky.')
    }
  }

  function lost(event: Event) {
    event.preventDefault()
    clearTimeout(timer)
    renderer = undefined
    onFailure('Waiting for graphics to recover…')
  }

  function visibility() {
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
    preview(date?: Date) { preview = date; redraw() },
    dispose() {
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
