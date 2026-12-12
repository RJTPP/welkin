import { getMoonIllumination, getMoonPosition, getPosition } from 'suncalc'
import type { Settings } from '../settings'

const radians = Math.PI / 180
const tau = 2 * Math.PI

function localMinutes(date: Date, timeZone: string) {
  if (!timeZone) return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
  const [hours, minutes, seconds] = clock.format(date).split(':').map(Number)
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
  const lunarAngle = sun.angle - phase * tau
  const moonHeight = moon ? Math.sin(moon.altitude) : Math.sin(lunarAngle)
  const moonOffset = moon
    ? Math.sin(moon.azimuth) * Math.cos(moon.altitude)
    : -Math.cos(lunarAngle)

  return {
    elevation: sun.elevation,
    sunX: 0.5 + 0.165 * sun.eastWest,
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
  if (elevation < 1) return sunX < 0.5 ? 'Sunrise' : 'Sunset'
  if (elevation < 7) return 'Golden hour'
  return 'Daylight'
}
