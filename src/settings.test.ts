import { describe, expect, it } from 'vitest'
import { defaultSettings, sanitizeSettings, validateSettings } from './settings'

describe('local preferences', () => {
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
