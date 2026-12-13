import { holidaysFor, type Holiday } from '../scene/holidays'
import { PassingDetails } from '../scene/passing'
import { Compositor } from './compositor'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { defaultSettings, type Settings } from '../settings'
import { LOOP_SECONDS } from '../scene/motion'
import { civilDate, paintingFor, type Painting } from '../scene/calendar'
import { loadPainting, loadPaintings } from '../scene/painting'
import { skyAt } from '../scene/time'
import { startMeasurement } from './benchmark'

const benchmark = import.meta.env.VITE_BENCHMARK === '1'

type AmbientState = { battery: boolean; idle: boolean; occluded: boolean }
const active: AmbientState = { battery: false, idle: false, occluded: false }

// Some platforms pause the monotonic clock during sleep. Wall time also
// catches a suspension with no visibility or pageshow event.
function sampleTime() {
  return { tick: performance.now(), wall: Date.now() }
}
type Sample = ReturnType<typeof sampleTime>

function interrupted(start: Sample, end: Sample) {
  return end.tick - start.tick >= 1000 || end.wall - start.wall >= 1000 || end.wall < start.wall
}

export function attachWindow(canvas: HTMLCanvasElement, onFailure: (reason: string) => void) {
  let renderer: Compositor | undefined
  let settings: Settings = { ...defaultSettings, season: 'original' }
  let preview: Date | undefined
  const events = new PassingDetails()
  let phase = 0
  let particleSeconds = 0
  let previousTick: Sample | undefined
  let lastProbe: Sample | undefined
  let frozen = false
  let state = active
  let pollTimer: number | undefined
  let request = 0
  let generation = 0
  let lastSecond = NaN
  let sky: ReturnType<typeof skyAt>
  let timer: number | undefined
  let measure: ReturnType<typeof startMeasurement> | undefined
  const started = performance.now()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')

  function suspend() {
    events.interrupt()
    request++
    clearTimeout(pollTimer)
    clearTimeout(timer)
    previousTick = undefined
  }

  // Only redraw on a change to the drawing policy. Polling while fully
  // covered lets the window recover even without a visibilitychange event.
  async function poll() {
    if (!isTauri() || !renderer || document.hidden) return
    clearTimeout(pollTimer)
    const id = ++request
    const sent = sampleTime()
    lastProbe = sent
    // A dropped reply is not evidence of a reveal or a power change.
    // Keep the last policy until a new sample or WebKit reveal arrives.
    const next = await invoke<AmbientState>('ambient_state').catch(() => state)
    if (id !== request || document.hidden) return
    // A pre-sleep response can run before the overdue drawing timer.
    if (interrupted(sent, sampleTime())) {
      void poll()
      return
    }
    const previous = state
    state = next
    if (state.occluded !== previous.occluded || state.idle !== previous.idle) {
      events.interrupt()
      previousTick = undefined
      redraw()
    } else if (state.battery !== previous.battery && previousTick !== undefined) {
      schedule(false)
    }
    pollTimer = window.setTimeout(poll, state.idle || state.occluded ? 3000 : 15_000)
  }

  function schedule(still: boolean) {
    clearTimeout(timer)
    if (still && preview) return
    const delay = still ? 60_000 - Date.now() % 60_000 : state.battery ? 250 : 67
    timer = window.setTimeout(redraw, delay)
  }

  let holidays: Holiday[] = []
  let requested: Painting | undefined
  let revision = 0
  let pending: HTMLImageElement | null | undefined
  function selectPainting(instant: Date, target: Compositor) {
    const date = civilDate(instant, settings.timeZone)
    holidays = holidaysFor(date, settings)
    const choice = paintingFor(date, settings.season,
      settings.hemisphere, settings.latitude)
    if (requested === choice) {
      if (pending === undefined) return
      const image = pending
      pending = undefined
      try {
        if (image) target.setPainting(choice, image)
        else target.setPainting('original')
      } catch {
        target.setPainting('original')
      }
      return
    }
    pending = undefined
    requested = choice
    const id = ++revision
    if (choice === 'original' || choice === 'summer') {
      target.setPainting(choice)
      return
    }
    // Keep the previous complete image until the selected one has decoded.
    void loadPainting('/' + choice + '.png').catch(() => null).then(image => {
      if (revision !== id || renderer !== target) return
      // A hidden scene may have crossed midnight or received new settings.
      // Re-evaluate on a visible draw before committing a decoded texture.
      pending = image
      lastSecond = NaN
      redraw()
    })
  }

  function redraw() {
    clearTimeout(timer)
    if (!renderer || document.hidden || state.occluded) return
    const now = sampleTime()
    const elapsed = now.tick - started
    const still = frozen || !settings.motion || motion.matches || state.idle ||
      (benchmark && elapsed >= 9000 && elapsed < 18000)
    // A late callback after system sleep samples the current sky immediately.
    // Only advance decoration across ordinary, uninterrupted frame intervals.
    let delta = 0
    if (still) events.interrupt()
    if (!still && previousTick !== undefined) {
      if (interrupted(previousTick, now)) {
        events.interrupt()
        // Refresh once if the drawing timer beats the native reply on wake.
        if (lastProbe && interrupted(lastProbe, now)) void poll()
      } else {
        delta = (now.tick - previousTick.tick) / 1000
        phase = (phase + delta) % LOOP_SECONDS
      }
    }
    previousTick = still ? undefined : now
    const instant = preview ?? new Date(now.wall)
    const second = Math.floor(instant.getTime() / 1000)
    if (!sky || lastSecond !== second) {
      lastSecond = second
      sky = skyAt(instant, settings)
      selectPainting(instant, renderer)
    }
    const passage = events.advance(delta, settings.motion && settings.passing, sky)
    const particles = settings.particles && settings.season !== 'original' && !still
    if (particles) particleSeconds += delta
    renderer.draw(sky, phase, still ? undefined : passage, particles ? particleSeconds : undefined, holidays)
    measure?.record(performance.now() - now.tick)
    schedule(still)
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
      requested = undefined
      lastSecond = NaN
      renderer = new Compositor(canvas, paintings)
      void poll()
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
    suspend()
    renderer = undefined
    onFailure('Waiting for graphics to recover…')
  }

  function visibility(event: Event) {
    suspend()
    if (event.type === 'visibilitychange' && !document.hidden && state.occluded) {
      // WebKit saw a real hide/show. A failed native query must not
      // leave the newly visible window waiting on an old cover.
      state = { ...state, occluded: false }
    }
    void poll()
    measure?.report(document.hidden ? 'hidden' : 'visible')
    redraw()
  }

  // AppKit can notice a cover independently of WebKit. Recheck current
  // flags instead of trusting the ordering of the two notifications.
  function ambientChanged(clockChanged: boolean) {
    if (clockChanged) {
      // Changing the device zone can change daylight in the same UTC
      // second. A suspended idle or reduced-motion timer may still have
      // most of a minute left when the machine wakes.
      lastSecond = NaN
      events.interrupt()
      previousTick = undefined
      redraw()
    }
    void poll()
  }

  const size = new ResizeObserver(resize)
  size.observe(canvas)
  window.addEventListener('resize', resize)
  motion.addEventListener('change', redraw)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pageshow', visibility)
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
    ambientChanged,
    configure(next: Settings) {
      if (!next.passing || !next.motion) events.disable()
      settings = next
      lastSecond = NaN
      redraw()
    },
    preview(date?: Date, seconds?: number) {
      preview = date
      frozen = seconds !== undefined
      if (seconds !== undefined) phase = seconds % LOOP_SECONDS
      redraw()
    },
    motionSeconds() { return phase },
    dispose() {
      generation++
      suspend()
      probes.forEach(id => clearTimeout(id))
      size.disconnect()
      motion.removeEventListener('change', redraw)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pageshow', visibility)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', initialize)
      renderer?.dispose()
      renderer = undefined
    },
  }
}
