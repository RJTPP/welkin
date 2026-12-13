import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultSettings, readSettings, sanitizeSettings, saveSettings, validateSettings } from './settings'

describe('local preferences', () => {
  it('preserves earlier preferences and starts with hover fading off', () => {
    const earlier = {
      latitude: 0, longitude: 30, timeZone: 'UTC', sunrise: '22:00', sunset: '04:00',
      clock: 'always', alwaysOnTop: false,
    }
    expect(sanitizeSettings(earlier)).toEqual({ ...defaultSettings, ...earlier })
    expect(sanitizeSettings({ ...earlier, fadeOnHover: 'true' })).toEqual({ ...defaultSettings, ...earlier })
  })

  it('keeps click-through out of shared preferences', () => {
    expect(sanitizeSettings({ fadeOnHover: true, clickThrough: true })).toEqual({
      ...defaultSettings, fadeOnHover: true,
    })
  })

  it('allows the equator and prime meridian and rounds only valid pairs', () => {
    const input = { ...defaultSettings, latitude: 0, longitude: -27.88645 }
    expect(validateSettings(input)).toBe('')
    expect(sanitizeSettings({ ...input, extra: 123 })).toEqual({ ...input, longitude: -27.89 })
    expect(sanitizeSettings({ ...input, longitude: 0 }).longitude).toBe(0)
  })

  it.each([[91, 0], [NaN, 4], [null, 0], [1, -181], [0, null]])(
    'rejects invalid coordinate pair %s, %s', (latitude, longitude) => {
      const input = { ...defaultSettings, latitude, longitude }
      expect(validateSettings(input)).not.toBe('')
      expect(sanitizeSettings(input)).toEqual(defaultSettings)
    },
  )

  it('keeps valid unrelated choices if stored settings are corrupt', () => {
    const value = { timeZone: 'Missing/Zone', sunrise: '07:00', sunset: 6, clock: 'hidden', alwaysOnTop: false }
    expect(sanitizeSettings(value)).toEqual({ ...defaultSettings, clock: 'hidden', alwaysOnTop: false })
    expect(sanitizeSettings(null)).toEqual(defaultSettings)
    expect(validateSettings({ ...defaultSettings, timeZone: value.timeZone })).not.toBe('')
  })

  it('accepts manual daylight without coordinates and daylight spanning midnight', () => {
    const input = { ...defaultSettings, timeZone: 'UTC', sunrise: '22:00', sunset: '04:00' }
    expect(validateSettings(input)).toBe('')
    expect(sanitizeSettings(input)).toEqual(input)
    for (const sunset of ['22:00', '24:00', '23:60', '', '4:00']) {
      expect(validateSettings({ ...input, sunset })).not.toBe('')
      expect(sanitizeSettings({ ...input, sunset }).sunrise).toBe('')
    }
  })
})

describe('browser preferences', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('clears both saved coordinates without losing the zone, daylight hours or hover preference', async () => {
    let stored: string | null = null
    vi.stubGlobal('localStorage', {
      getItem: () => stored,
      setItem: (_key: string, value: string) => { stored = value },
    })
    expect(await readSettings()).toEqual(defaultSettings)
    const manual = { ...defaultSettings, timeZone: 'UTC', sunrise: '06:30', sunset: '17:30', fadeOnHover: true }
    await saveSettings({ ...manual, latitude: 0, longitude: 30.126 })
    expect(await readSettings()).toEqual({ ...manual, latitude: 0, longitude: 30.13 })
    await saveSettings({ ...await readSettings(), latitude: null, longitude: null })
    expect(await readSettings()).toEqual(manual)
  })
})

it('round trips legacy data and leaves newer preferences untouched', async () => {
  let stored = JSON.stringify({ latitude:0,longitude:0,timeZone:'UTC',clock:'always',sunrise:'22:00',sunset:'05:00' })
  vi.stubGlobal('localStorage',{ getItem:()=>stored, setItem:(_key:string,v:string)=>{stored=v} })
  try {
    const migrated = await readSettings()
    await saveSettings(migrated)
    expect(await readSettings()).toEqual(migrated)
    stored = 'invalid'
    await saveSettings(migrated)
    expect(await readSettings()).toEqual(migrated)
    for (const future of [{schemaVersion:2}, {version:9}]) {
      stored = JSON.stringify(future)
      await expect(readSettings()).rejects.toThrow('newer')
      await expect(saveSettings(migrated)).rejects.toThrow('newer')
      expect(JSON.parse(stored)).toEqual(future)
    }
  } finally { vi.unstubAllGlobals() }
})

it('keeps seasonal selections and ignores unknown choices', () => {
  expect(sanitizeSettings({ season: 'winter', hemisphere: 'south' }))
    .toMatchObject({ season: 'winter', hemisphere: 'south' })
  expect(sanitizeSettings({ season: 'rain', hemisphere: 'east' })).toEqual(defaultSettings)
})
