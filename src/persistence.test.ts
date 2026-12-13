import { beforeEach, expect, test, vi } from 'vitest'
import { completeSetup, needsSetup, defaultSettings, readSettings, saveSettings } from './settings'

const mock = vi.hoisted(() => ({
  complete: false, stored: {} as unknown, save: vi.fn(), emit: vi.fn(),
}))
vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: async () => true }))
vi.mock('@tauri-apps/api/event', () => ({ emit: mock.emit }))
vi.mock('@tauri-apps/plugin-store', () => ({
  LazyStore: class {
    async get(key: string) { return key === 'preferences' ? mock.stored : mock.complete }
    async set(key: string, value: unknown) {
      if (key === 'preferences') mock.stored = value
      else mock.complete = !!value
    }
    save = mock.save
  },
}))

const changed = { ...defaultSettings, latitude: 45, longitude: 15 }
beforeEach(() => {
  vi.resetAllMocks()
  mock.complete = false
  mock.stored = defaultSettings
})

test('failed writes restore the prior preferences in memory', async () => {
  mock.save.mockRejectedValueOnce(new Error('disk full'))
  await expect(saveSettings(changed)).rejects.toThrow('disk full')
  expect(await readSettings()).toEqual(defaultSettings)
  expect(mock.emit).not.toHaveBeenCalled()
})

test('a lost notification leaves a successful save intact', async () => {
  mock.emit.mockRejectedValueOnce(new Error('no listener'))
  expect(await saveSettings(changed)).toBe('refresh-needed')
  expect(await readSettings()).toEqual(changed)
  expect(mock.emit).toHaveBeenCalledWith('welkin:settings')
})

const details = { passing: true, christmas: true, lunarNewYear: true }

test('saved opt-outs survive a reload and unrelated edits', async () => {
  const off = { passing: false, christmas: false, lunarNewYear: false }
  mock.stored = { ...off, season: 'summer' }
  await saveSettings({ ...await readSettings(), opacity: 70 })
  expect(await readSettings()).toMatchObject({ ...off, season: 'summer', opacity: 70 })
})

test('an old profile with preferences or only a setup marker retains Original', async () => {
  mock.stored = { motion: false }
  expect(await readSettings()).toMatchObject({ season: 'original', motion: false, ...details })
  mock.stored = undefined
  mock.complete = true
  expect(await readSettings()).toMatchObject({ season: 'original', ...details })
  await completeSetup()
  expect(mock.stored).toBeUndefined()
})

test('fresh skip remembers Automatic and failed skip permits retry', async () => {
  mock.stored = undefined
  expect(await readSettings()).toMatchObject({ season: 'automatic', ...details })
  mock.save.mockRejectedValueOnce(new Error('disk full'))
  await expect(completeSetup()).rejects.toThrow()
  expect(await needsSetup()).toBe(true)
  await completeSetup()
  expect(await needsSetup()).toBe(false)
  expect(await readSettings()).toMatchObject({ season: 'automatic', ...details })
  await saveSettings({ ...defaultSettings, passing: false })
  expect((await readSettings()).passing).toBe(false)
})

test('a fresh menu edit still offers setup and survives skipping it', async () => {
  mock.stored = { season: 'automatic', setupPending: true, clock: 'always' }
  expect(await needsSetup()).toBe(true)
  await completeSetup()
  expect(await needsSetup()).toBe(false)
  expect(await readSettings()).toMatchObject({ season: 'automatic', clock: 'always' })
})

test('holiday choices default on for invalid values and persist independently', async () => {
  mock.stored = { christmas: 'yes', lunarNewYear: 1 }
  expect(await readSettings()).toMatchObject(details)
  for (const choices of [{ christmas: true, lunarNewYear: false }, { christmas: false, lunarNewYear: true }]) {
    await saveSettings({ ...defaultSettings, ...choices })
    expect(await readSettings()).toMatchObject(choices)
  }
})
