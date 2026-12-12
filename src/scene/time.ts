import { getMoonIllumination, getMoonPosition, getPosition, getTimes } from 'suncalc'
import type { Settings } from '../settings'

const radians = Math.PI / 180
const tau = 2 * Math.PI

// Keep one formatter for an explicit zone. The device zone can change
// while Welkin is open, so its local clock always comes from the Date.
let manualClock: { zone: string; clock: Intl.DateTimeFormat }

function localMinutes(date: Date, timeZone: string) {
  if (!timeZone) return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60
  if (manualClock?.zone !== timeZone) {
    manualClock = {
      zone: timeZone,
      clock: new Intl.DateTimeFormat('en-GB', {
        timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit',
      }),
    }
  }
  const [hours, minutes, seconds] = manualClock.clock.format(date).split(':').map(Number)
  return hours * 60 + minutes + seconds / 60
}

function minutes(value: string) {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}

// Interpolate each half separately. A manual day may cross local midnight.
function manualSun(date: Date, settings: Settings) {
  const start = minutes(settings.sunrise || '06:00')
  const length = (minutes(settings.sunset || '18:00') - start + 1440) % 1440
  const offset = (localMinutes(date, settings.timeZone) - start + 1440) % 1440
  const cycle = offset < length
    ? offset / length
    : 1 + (offset - length) / (1440 - length)
  const angle = cycle * Math.PI
  return { elevation: 60 * Math.sin(angle), eastWest: -Math.cos(angle), angle }
}

// SunCalc's illuminated-limb angle switches sign near a full moon. Use
// unwrapped half-day samples for the illustrative orbit so this change
// cannot move the disc a whole diameter between successive frames.
function orbitPhase(date: Date) {
  const interval = 12 * 3600_000
  const time = date.getTime()
  const start = Math.floor(time / interval) * interval
  const a = getMoonIllumination(new Date(start)).phase
  const b = getMoonIllumination(new Date(start + interval)).phase
  const delta = b - a
  return a + (delta - Math.round(delta)) * (time - start) / interval
}

function smoothstep(low: number, high: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

// Elevation is in degrees. The illustrated sun travels from left to right,
// so dawn and dusk can use different palettes at the same elevation.
export function lightingAt(elevation: number, sunX: number) {
  return {
    day: smoothstep(3, 24, elevation),
    night: 1 - smoothstep(-15, -3, elevation),
    morning: 1 - smoothstep(0.35, 0.65, sunX),
    lamps: 1 - smoothstep(-4, 7, elevation),
  }
}

export function skyAt(date: Date, settings: Settings) {
  const { latitude, longitude } = settings
  const { phase } = getMoonIllumination(date)
  const located = latitude !== null && longitude !== null
  let sun
  if (located && !settings.sunrise) {
    // Project east/west onto the illustration without an azimuth jump at
    // noon. Use the apparent upper limb for the sunrise/sunset crossing.
    const position = getPosition(date, latitude, longitude)
    sun = {
      elevation: position.altitude / radians + 0.833,
      eastWest: Math.sin(position.azimuth) * Math.cos(position.altitude),
      angle: 0,
    }
  } else {
    sun = manualSun(date, settings)
  }

  // With no coordinates the moon follows a phase-shifted illustrative arc.
  const moon = located ? getMoonPosition(date, latitude, longitude) : null
  const lunarAngle = moon ? 0 : sun.angle - orbitPhase(date) * tau
  const moonHeight = moon ? Math.sin(moon.altitude) : Math.sin(lunarAngle)
  const moonOffset = moon
    ? Math.sin(moon.azimuth) * Math.cos(moon.altitude)
    : -Math.cos(lunarAngle)

  const sunX = 0.5 + 0.165 * sun.eastWest
  return {
    ...lightingAt(sun.elevation, sunX),
    elevation: sun.elevation,
    sunX,
    sunY: 0.594 - 0.48 * Math.sin(sun.elevation * radians),
    moonX: 0.5 + 0.25 * moonOffset,
    moonY: 0.594 - 0.46 * moonHeight,
    phase,
  }
}

export function skyLabel(date: Date, settings: Settings): string {
  const { elevation, sunX } = skyAt(date, settings)
  if (elevation < -12) return 'Night'
  if (elevation < -3) return 'Blue hour'
  if (elevation < 1) {
    const { latitude, longitude } = settings
    if (!settings.sunrise && latitude !== null && longitude !== null) {
      const events = getTimes(date, latitude, longitude)
      if (!Number.isFinite(events.sunrise.getTime())) return 'Twilight'
    }
    return sunX < 0.5 ? 'Sunrise' : 'Sunset'
  }
  if (elevation < 7) return 'Golden hour'
  return 'Daylight'
}

// Events for this calendar day in the selected clock zone. Longitude and
// clock zone may disagree, so filter each crossing by its local calendar date.
export function daylightSummary(date: Date, s: Settings) {
  const zone = s.timeZone || undefined
  const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })
  if (s.sunrise || s.latitude == null || s.longitude == null) {
    return { source: s.sunrise ? 'Manual hours' : 'Default hours', rise: s.sunrise || '06:00', set: s.sunset || '18:00' }
  }
  const today = calendar.format(date)
  let rise = 'No sunrise'
  let set = 'No sunset'
  // Near polar transitions there can be just one event. Follow the
  // same horizon as skyAt, including a 25-hour day at a DST boundary.
  const elevation = (ms: number) => getPosition(new Date(ms), s.latitude!, s.longitude!).altitude + 0.833 * radians
  function crossing(low: number, high: number, rising: boolean) {
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2)
      if ((elevation(mid) >= 0) === rising) high = mid
      else low = mid
    }
    if (calendar.format(high) !== today) return
    if (rising) rise = clock.format(high)
    else set = clock.format(high)
  }

  // A very short polar day or night can fit between samples. Refine the
  // turning point only when the three samples around it agree in sign.
  function checkTurn(low: number, high: number, above: boolean) {
    let left = low
    let right = high
    while (right - left > 2) {
      const step = Math.floor((right - left) / 3)
      if ((elevation(left + step) < elevation(right - step)) === above) right -= step
      else left += step
    }
    const turn = left + 1
    if ((elevation(turn) >= 0) !== above) {
      crossing(low, turn, !above)
      crossing(turn, high, above)
    }
  }

  const minute = 60_000
  const start = Math.floor(date.getTime() / minute) * minute - 26 * 3600000
  let previous = elevation(start - minute)
  let current = elevation(start)
  for (let t = start + minute; t <= start + 52 * 3600000; t += minute) {
    const next = elevation(t)
    const above = current >= 0
    if ((next >= 0) !== above) crossing(t - minute, t, !above)
    else if ((previous >= 0) === above) {
      const turns = above ? previous >= current && current < next : previous <= current && current > next
      if (turns) checkTurn(t - 2 * minute, t, above)
    }
    previous = current
    current = next
  }
  return { source: 'Local sun', rise, set }
}
