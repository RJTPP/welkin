<script lang="ts">
  import { onMount } from 'svelte'
  import { invoke, isTauri } from '@tauri-apps/api/core'
  import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
  import { defaultSettings, readSettings, saveSettings, validateSettings } from './settings'

  let { close }: { close: (saved: boolean) => void } = $props()
  const native = isTauri()
  const systemZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const zones = Intl.supportedValuesOf?.('timeZone') ?? []
  let draft = $state({ ...defaultSettings })
  let override = $state(false)
  let autostart = $state(false)
  let initialAutostart = $state<boolean>()
  let loading = $state(true)
  let locating = $state(false)
  let saving = $state(false)
  let message = $state('')

  onMount(() => {
    async function init() {
      try {
        draft = await readSettings()
        override = Boolean(draft.sunrise)
      } catch {
        message = 'Could not load settings. Saving will replace them.'
      }
      if (native && import.meta.env.PROD) {
        initialAutostart = await isEnabled().catch(() => undefined)
        autostart = initialAutostart ?? false
      }
      loading = false
    }
    void init()
  })

  async function locate() {
    message = ''
    locating = true
    try {
      const [latitude, longitude] = await invoke<[number, number]>('locate')
      draft.latitude = Number(latitude.toFixed(2))
      draft.longitude = Number(longitude.toFixed(2))
    } catch (error) {
      message = typeof error === 'string' ? error : 'Location unavailable. Enter coordinates or set daylight hours below.'
    } finally {
      locating = false
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (loading || saving || locating) return
    const value = {
      ...draft,
      latitude: draft.latitude ?? null,
      longitude: draft.longitude ?? null,
      timeZone: draft.timeZone.trim(),
      sunrise: override ? draft.sunrise : '',
      sunset: override ? draft.sunset : '',
    }
    message = validateSettings(value)
    if (message) return
    saving = true
    try {
      if (await saveSettings(value) === 'refresh-needed') {
        message = 'Preferences saved. Restart Welkin to refresh the scene. Login settings were unchanged.'
        saving = false
        return
      }
    } catch {
      message = 'Could not save your preferences. Please try again.'
      saving = false
      return
    }
    if (native && initialAutostart !== undefined && initialAutostart !== autostart) {
      try {
        await (autostart ? enable() : disable())
      } catch {
        message = 'Settings saved, but the login option could not be changed.'
        saving = false
        return
      }
    }
    close(true)
  }
</script>

<form aria-label="Welkin settings" onsubmit={submit} autocomplete="off">
  <fieldset disabled={loading || saving}>
    <div class="heading">
      <h2>Local sky</h2>
      {#if native}
        <button type="button" class="locate" disabled={locating} onclick={locate}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="6.6"/><circle cx="10" cy="10" r="2"/>
            <path d="M10 0v5m0 10v5M0 10h5m10 0h5"/>
          </svg>
          {locating ? 'Locating…' : 'Use my location'}
        </button>
      {/if}
    </div>
    <p>Coordinates stay on this device, rounded to two decimals.
      {#if draft.latitude == null && draft.longitude == null && !override}
        Without a location, daylight runs from 06:00 to 18:00.
      {/if}
    </p>
    <div class="pair">
      <label>Latitude
        <input type="number" step="any" min="-90" max="90" placeholder="−90 to 90"
          bind:value={draft.latitude} disabled={locating} />
      </label>
      <label>Longitude
        <input type="number" step="any" min="-180" max="180" placeholder="−180 to 180"
          bind:value={draft.longitude} disabled={locating} />
      </label>
    </div>
    <label class="zone">Time zone
      <input type="text" placeholder={'System · ' + systemZone} list="zones" spellcheck="false"
        autocapitalize="none" bind:value={draft.timeZone} />
    </label>
    <datalist id="zones">
      <option value="UTC"></option>
      {#each zones as zone}<option value={zone}></option>{/each}
    </datalist>
    <label class="option">
      <input type="checkbox" bind:checked={override} />
      Set sunrise and sunset manually
    </label>
    {#if override}
      <div class="pair hours">
        <label>Sunrise<input type="time" required bind:value={draft.sunrise} /></label>
        <label>Sunset<input type="time" required bind:value={draft.sunset} /></label>
      </div>
    {/if}

    <h2 class="divider">Window</h2>
    <label class="row">
      Clock
      <select bind:value={draft.clock}>
        <option value="hover">Show on hover</option>
        <option value="always">Always visible</option>
        <option value="hidden">Hidden</option>
      </select>
    </label>
    {#if native}
      <label class="option"><input type="checkbox" bind:checked={draft.alwaysOnTop} /> Keep on top</label>
      <label class="option">
        <input type="checkbox" disabled={initialAutostart === undefined} bind:checked={autostart} />
        Open at login{initialAutostart === undefined && !loading ? ' (unavailable)' : ''}
      </label>
    {/if}
  </fieldset>

  <footer>
    {#if message}<p role="alert">{message}</p>{/if}
    <button type="button" disabled={saving} onclick={() => close(false)}>Cancel</button>
    <button type="submit" disabled={saving || locating || loading}>{saving ? 'Saving…' : 'Save'}</button>
  </footer>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    background: #fcf6ea;
    color: #34291e;
    font: 13px/1.35 system-ui, sans-serif;
    color-scheme: light;
  }
  fieldset { margin: 0; padding: 21px 24px; border: 0; min-width: 0; flex: 1 }
  h2 { font: 23px/1.2 Georgia, serif; letter-spacing: -.025em; margin: 0 }
  .heading, .row, footer { display: flex; align-items: center; justify-content: space-between; gap: 8px }
  p { color: #6c5948; margin: 6px 0 15px; font-size: 12px }
  .pair { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px }
  label { display: grid; gap: 5px; font-weight: 500; min-width: 0 }
  .zone, .hours { margin-top: 12px }
  input, button, select {
    box-sizing: border-box;
    font: inherit;
    color: inherit;
    border: 1px solid #c9b79e;
    background: #fffdf7;
    border-radius: 7px;
  }
  input:not([type=checkbox]), select { min-width: 0; padding: 5px 9px; height: 33px }
  input::placeholder { color: #837767 }
  .option { display: flex; align-items: center; gap: 8px; margin-top: 13px; cursor: pointer }
  input[type=checkbox] { margin: 0; width: 16px; height: 16px; accent-color: #8e431c }
  .divider { padding: 14px 0 10px; border-top: 1px solid #ddccaf; margin-top: 17px }
  footer {
    position: sticky;
    bottom: 0;
    justify-content: flex-end;
    flex-wrap: wrap;
    padding: 13px 24px;
    border-top: 1px solid #ddccaf;
    background: #f6ecd9;
  }
  footer p { color: #8b3219; margin: 0; width: 100% }
  button { cursor: pointer; min-width: 75px; padding: 6px 14px; font-weight: 500 }
  button[type=submit] { background: #843c20; color: white; border-color: #843c20 }
  .locate { display: flex; align-items: center; gap: 5px; padding: 5px 9px; color: #823916; font-size: 12px }
  svg { width: 14px; fill: none; stroke: currentColor; stroke-width: 1.5 }
  button:hover { filter: brightness(.95) }
  :disabled { cursor: default; opacity: .7 }
  :focus-visible { outline: 2px solid #8e431c; outline-offset: 2px }
</style>
