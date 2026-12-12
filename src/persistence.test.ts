import { beforeEach, expect, test, vi } from 'vitest'
import { defaultSettings, readSettings, saveSettings } from './settings'

const mock = vi.hoisted(() => ({
  stored: {} as unknown, save: vi.fn(), emit: vi.fn(),
}))
vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: async () => true }))
vi.mock('@tauri-apps/api/event', () => ({ emit: mock.emit }))
vi.mock('@tauri-apps/plugin-store', () => ({
  LazyStore: class {
    async get(key: string) { return key === 'preferences' ? mock.stored : undefined }
    async set(_key: string, value: unknown) { mock.stored = value }
    save = mock.save
  },
}))

const changed = { ...defaultSettings, latitude: 45, longitude: 15 }
beforeEach(() => {
  vi.resetAllMocks()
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
