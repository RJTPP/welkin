import { seasons, type Hemisphere, type SeasonChoice } from './scene/calendar'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { emit } from '@tauri-apps/api/event'
import { LazyStore } from '@tauri-apps/plugin-store'

export type Settings = {
  latitude: number | null
  longitude: number | null
  timeZone: string
  sunrise: string
  sunset: string
  clock: 'hidden' | 'hover' | 'always'
  alwaysOnTop: boolean
  fadeOnHover: boolean
  hemisphere: Hemisphere
  season: SeasonChoice
  particles: boolean
  christmas: boolean
  lunarNewYear: boolean
  passing: boolean
  motion: boolean
  opacity: number
}

export const defaultSettings: Settings = {
  latitude: null,
  longitude: null,
  timeZone: '',
  sunrise: '',
  sunset: '',
  clock: 'hover',
  alwaysOnTop: true,
  fadeOnHover: false,
  hemisphere: 'automatic',
  season: 'automatic',
  particles: true,
  christmas: true,
  lunarNewYear: true,
  passing: true,
  motion: true,
  opacity: 100,
}

// A painting may load before the store. Wait for saved preferences before
// showing optional details, including when a read fails or a preview ends.
export const startupSettings: Settings = {
  ...defaultSettings, season: 'original', passing: false, christmas: false, lunarNewYear: false,
}

function validZone(zone: unknown): zone is string {
  if (typeof zone !== 'string') return false
  if (zone === '') return true
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: zone })
    return true
  } catch {
    return false
  }
}

function validCoordinate(value: unknown, limit: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit
}

function validTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export function validateSettings(input: Settings): string {
  if (input.latitude != null || input.longitude != null) {
    if (!validCoordinate(input.latitude, 90)) return 'Enter a latitude from −90 to 90.'
    if (!validCoordinate(input.longitude, 180)) return 'Enter a longitude from −180 to 180.'
  }
  if (!validZone(input.timeZone)) return 'Choose a valid time zone or leave it blank to follow your device.'
  if (input.sunrise || input.sunset) {
    if (!validTime(input.sunrise) || !validTime(input.sunset)) return 'Choose both sunrise and sunset.'
    if (input.sunrise === input.sunset) return 'Sunrise and sunset must be different.'
  }
  return ''
}

// Whitelist fields on both read and write. Never save a partial coordinate pair,
// the original device location, or fields added by an older version of Welkin.
export function sanitizeSettings(value: unknown): Settings {
  const settings = { ...defaultSettings }
  if (!value || typeof value !== 'object') return settings
  const { latitude, longitude, timeZone, sunrise, sunset, clock, alwaysOnTop, fadeOnHover, motion, opacity } = value as Partial<Settings>
  if (validCoordinate(latitude, 90) && validCoordinate(longitude, 180)) {
    settings.latitude = Number(latitude.toFixed(2))
    settings.longitude = Number(longitude.toFixed(2))
  }
  if (validZone(timeZone)) settings.timeZone = timeZone
  if (validTime(sunrise) && validTime(sunset) && sunrise !== sunset) {
    settings.sunrise = sunrise
    settings.sunset = sunset
  }
  if (clock === 'hidden' || clock === 'hover' || clock === 'always') settings.clock = clock
  if (typeof alwaysOnTop === 'boolean') settings.alwaysOnTop = alwaysOnTop
  if (typeof fadeOnHover === 'boolean') settings.fadeOnHover = fadeOnHover
  const { particles, passing, christmas, lunarNewYear, season, hemisphere } = value as Partial<Settings>
  if (typeof christmas === 'boolean') settings.christmas = christmas
  if (typeof lunarNewYear === 'boolean') settings.lunarNewYear = lunarNewYear
  if (typeof particles === 'boolean') settings.particles = particles
  if (typeof passing === 'boolean') settings.passing = passing
  if (hemisphere === 'north' || hemisphere === 'south') settings.hemisphere = hemisphere
  if (season === 'original' || season === 'automatic' || (season && seasons.some(s => s === season))) {
    settings.season = season
  }
  if (typeof motion === 'boolean') settings.motion = motion
  if (typeof opacity === 'number' && Number.isInteger(opacity) && opacity >= 40 && opacity <= 100) settings.opacity = opacity
  return settings
}

const store = new LazyStore('settings.json', { autoSave: false, defaults: {} })
const previewKey = 'welkin.preferences'

export class NewerSettings extends Error {
  constructor() { super('These settings are unreadable or need a newer version of Welkin. Your data is unchanged.') }
}

async function checkFormat() {
  if (isTauri() && !(await invoke<boolean>('preferences_supported'))) {
    throw new NewerSettings()
  }
}

export async function readSettings(): Promise<Settings> {
  await checkFormat()
  const value = isTauri()
    ? await store.get('preferences')
    : JSON.parse(localStorage.getItem(previewKey) ?? 'null')
  if (value && typeof value === 'object' && ('schemaVersion' in value || 'version' in value)) throw new NewerSettings()
  // Legacy profiles may contain only setupComplete after skipping setup.
  if (value == null && !(isTauri() && await store.get('setupComplete'))) return { ...defaultSettings }
  const result = sanitizeSettings(value)
  if (!value || typeof value !== 'object' || !('season' in value)) result.season = 'original'
  return result
}

export async function saveSettings(settings: Settings): Promise<'saved' | 'refresh-needed'> {
  const error = validateSettings(settings)
  if (error) throw new Error(error)
  const value = sanitizeSettings(settings)
  if (isTauri()) {
    const baseline = await readSettings()
    const previous = await store.get('preferences') ?? {
      ...baseline, setupPending: await needsSetup(),
    }
    try {
      await store.set('preferences', value)
      await store.save()
    } catch (error) {
      // Store can flush its in-memory values again when the app exits.
      await store.set('preferences', previous)
      throw error
    }
    // Notify the main window without broadcasting coordinates.
    try {
      await emit('welkin:settings')
    } catch {
      return 'refresh-needed'
    }
  } else {
    try {
      await readSettings()
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
    localStorage.setItem(previewKey, JSON.stringify(value))
  }
  return 'saved'
}

export type Appearance = Pick<Settings,'clock'|'motion'|'opacity'|'particles'|'passing'|'christmas'|'lunarNewYear'|'season'|'hemisphere'>

export function appearance({ clock, motion, opacity, particles, passing, christmas, lunarNewYear, season, hemisphere }: Settings): Appearance {
  return { clock, motion, opacity, particles, passing, christmas, lunarNewYear, season, hemisphere }
}

export async function needsSetup() {
  await checkFormat()
  if (!isTauri() || await store.get('setupComplete')) return false
  const preferences = await store.get<{ setupPending?: boolean }>('preferences')
  return preferences == null || preferences.setupPending === true
}

export async function completeSetup() {
  if (!isTauri()) return
  if (!(await needsSetup())) return
  // A menu-only write may already contain a clock or window preference.
  // The normal save path clears the transient setupPending flag.
  await saveSettings(await readSettings())
}
