<script lang="ts">
  import { locationRequest } from './location'
  import { onMount } from 'svelte'
  import { invoke, isTauri } from '@tauri-apps/api/core'
  import { listen, type UnlistenFn } from '@tauri-apps/api/event'
  import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
  import { defaultSettings, readSettings, saveSettings, validateSettings } from './settings'

  let { close }: { close: (saved: boolean) => void | Promise<void> } = $props()
  const native = isTauri()
  const systemZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const zones = Intl.supportedValuesOf?.('timeZone') ?? []
  let draft = $state({ ...defaultSettings })
  const hasCoordinates = $derived(draft.latitude != null || draft.longitude != null)
  let override = $state(false)
  let autostart = $state(false)
  let initialAutostart = $state<boolean>()
  let clickThrough = $state(false)
  let initialClickThrough = $state(false)
  let pendingInteraction = $state(false)
  let canChangeInteraction = $state(false)
  let unlisten: UnlistenFn | undefined
  let interactionRevision = 0
  let loading = $state(true)
  let locating = $state(false)
  let saving = $state(false)
  let message = $state('')

  // The menu can restore interaction while Settings is open. Keep this
  // switch separate from the draft so saving other options respects recovery.
  async function refreshInteraction() {
    const revision = ++interactionRevision
    canChangeInteraction = false
    try {
      const state = await invoke<{ available: boolean; enabled: boolean; pending: boolean }>('interaction_state')
      if (revision !== interactionRevision) return
      pendingInteraction = state.pending
      initialClickThrough = state.enabled
      clickThrough = state.enabled
      canChangeInteraction = state.available && !!unlisten
    } catch {
      // Other preferences remain usable even if the menu is unavailable.
    }
  }

  onMount(() => {
    let disposed = false
    const wake = native ? listen('welkin:ambient', lookup.resume).catch(() => undefined) : undefined
    async function init() {
      try {
        draft = await readSettings()
        override = Boolean(draft.sunrise)
      } catch {
        message = 'Could not load settings. Saving will replace them.'
      }
      if (native) {
        const stop = await listen('welkin:interaction', () => void refreshInteraction())
          .catch(() => undefined)
        if (disposed) return stop?.()
        unlisten = stop
        await refreshInteraction()
        if (import.meta.env.PROD) {
          initialAutostart = await isEnabled().catch(() => undefined)
          autostart = initialAutostart ?? false
        }
      }
      loading = false
    }
    void init()
    return () => {
      lookup.cancel()
      void wake?.then(stop => stop?.())
      disposed = true
      interactionRevision++
      unlisten?.()
    }
  })

  function clearCoordinates() {
    locationMessage = ''
    draft.latitude = null
    draft.longitude = null
    message = ''
  }

  let locationMessage = $state('')
  function manual() {
    lookup.cancel()
    locationMessage = ''
  }

  const lookup = locationRequest((phase, text, fix) => {
    locating = phase !== null
    locationMessage = text
    if (fix) [draft.latitude, draft.longitude] = fix
  })

  function dismiss() {
    if (saving) return
    lookup.cancel()
    void finish(false)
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
    locationMessage = ''
    message = validateSettings(value)
    if (message) return
    saving = true
    try {
      if (await saveSettings(value) === 'refresh-needed') {
        message = 'Preferences saved. Restart Welkin to refresh the scene. Click-through and login were unchanged.'
        saving = false
        return
      }
    } catch {
      message = 'Could not save your preferences. Please try again.'
      saving = false
      return
    }
    if (pendingInteraction && !canChangeInteraction) {
      message = 'Preferences saved. Reopen Settings to retry saving click-through.'
      saving = false
      return
    }
    if (canChangeInteraction && (pendingInteraction || clickThrough !== initialClickThrough)) {
      const enabled = clickThrough
      try {
        await invoke('set_click_through', { enabled })
        pendingInteraction = false
        initialClickThrough = enabled
      } catch {
        await refreshInteraction()
        message = pendingInteraction
          ? 'Click-through is off for this session. Save again to keep it off after restart. Login was unchanged.'
          : 'Preferences saved. Could not update click-through. Login was unchanged.'
        saving = false
        return
      }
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
    await finish(true)
  }

  async function finish(saved: boolean) {
    try {
      await close(saved)
    } catch {
      saving = false
      message = 'Could not close Settings. Try the window close button.'
    }
  }
</script>

<svelte:window onfocus={lookup.resume} onkeydown={event => {
  if (event.key === 'Escape') dismiss()
}} />
<svelte:document onvisibilitychange={lookup.resume} />

<form aria-label="Welkin settings" onsubmit={submit} autocomplete="off">
  <fieldset disabled={loading || saving}>
    <div class="heading">
      <h2>Local sky</h2>
      {#if native}
        <button type="button" class="locate" onclick={() => locating ? lookup.cancel() : lookup.start()}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="6.6"/><circle cx="10" cy="10" r="2"/>
            <path d="M10 0v5m0 10v5M0 10h5m10 0h5"/>
          </svg>
          {locating ? 'Cancel request' : 'Use my location'}
        </button>
      {/if}
    </div>
    <p>Coordinates stay on this device, rounded to two decimals.</p>
    <div class="pair">
      <label>Latitude
        <input type="number" step="any" min="-90" max="90" placeholder="−90 to 90"
          bind:value={draft.latitude} oninput={manual} />
      </label>
      <label>Longitude
        <input type="number" step="any" min="-180" max="180" placeholder="−180 to 180"
          bind:value={draft.longitude} oninput={manual} />
      </label>
    </div>
    <div class="hint">
      {#if hasCoordinates}
        <p>Update after travel.</p>
        <button type="button" class="clear" onclick={() => { lookup.cancel(); clearCoordinates() }}>Clear coordinates</button>
      {:else if override}
        <p>Daylight follows your hours below.</p>
      {:else}
        <p>Without a location, daylight runs from 06:00 to 18:00.</p>
      {/if}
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

    <div class="heading window">
      <h2>Window</h2>
      <label class="clock">
        Clock
        <select bind:value={draft.clock}>
          <option value="hover">Show on hover</option>
          <option value="always">Always visible</option>
          <option value="hidden">Hidden</option>
        </select>
      </label>
    </div>
    {#if native}
      <label class="option"><input type="checkbox" bind:checked={draft.alwaysOnTop} /> Keep on top</label>
    {/if}
    <label class="option">
      <input type="checkbox" disabled={clickThrough} bind:checked={draft.fadeOnHover} />
      Fade on hover
    </label>
    {#if native}
      <label class="option">
        <input type="checkbox" aria-describedby="interaction-hint"
          disabled={!canChangeInteraction} bind:checked={clickThrough} />
        Click-through
      </label>
      <p id="interaction-hint">
        {#if !canChangeInteraction && !loading}
          Click-through is unavailable. Check the Welkin menu or reopen Settings.
        {:else if pendingInteraction && !clickThrough}
          Click-through is off for now. Save to keep it off after restart.
        {:else if clickThrough}
          Hover actions and fading pause. Choose <strong>Restore interaction</strong> in the Welkin menu bar to use the window again.
        {:else}
          Send clicks to the app behind Welkin. Use <strong>Restore interaction</strong> in the menu bar to undo.
        {/if}
      </p>
      <label class="option">
        <input type="checkbox" disabled={initialAutostart === undefined} bind:checked={autostart} />
        Open at login{initialAutostart === undefined && !loading ? ' (unavailable)' : ''}
      </label>
    {/if}
  </fieldset>

  <footer>
    {#if locationMessage}<p role="status">{locationMessage}</p>{/if}
    {#if message}<p role="alert">{message}</p>{/if}
    <button type="button" disabled={saving} onclick={dismiss}>Cancel</button>
    <button type="submit" disabled={saving || locating || loading}>{saving ? 'Saving…' : 'Save'}</button>
  </footer>
</form>

<style>
  form {
    --surface: #fcf6ea;
    --text: #34291e;
    --secondary: #6c5948;
    --line: #ddccaf;
    --control: #fffdf7;
    --border: #c9b79e;
    --accent: #843c20;
    --action: #fffaf2;
    --footer: #f6ecd9;
    --alert: #8b3219;
    color-scheme: light;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    height: 100dvh;
    background: var(--surface);
    color: var(--text);
    font: 13px/1.4 system-ui, sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    form {
      --surface: #20232c;
      --text: #faf2e4;
      --secondary: #c0bfca;
      --line: #484955;
      --control: #2d313d;
      --border: #676976;
      --accent: #f5bc86;
      --action: #382011;
      --footer: #1b1e26;
      --alert: #ffb29a;
      color-scheme: dark;
    }
  }
  :global(dialog) form { height: auto; max-height: 92dvh }
  fieldset { margin: 0; padding: 18px 23px; border: 0; min-width: 0; min-height: 0; overflow: auto }
  h2 { font: 23px/1.2 Georgia, serif; letter-spacing: -.025em; margin: 0 }
  .heading, .hint, .clock, footer { display: flex; align-items: center; justify-content: space-between; gap: 8px }
  p { color: var(--secondary); margin: 6px 0 12px; font-size: 12px }
  .hint { margin-top: 3px; min-height: 24px }
  .hint p { margin: 0 }
  .pair { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px }
  label { display: grid; gap: 4px; font-weight: 500; min-width: 0 }
  .zone, .hours { margin-top: 9px }
  input, button, select {
    box-sizing: border-box;
    scroll-margin-block: 8px;
    font: inherit;
    color: inherit;
    border: 1px solid var(--border);
    background: var(--control);
    border-radius: 7px;
  }
  input:not([type=checkbox]), select { min-width: 0; padding: 5px 9px; height: 32px }
  input::placeholder { color: var(--secondary) }
  .option { display: flex; align-items: center; gap: 8px; margin-top: 10px; min-height: 21px; cursor: pointer }
  .option:has(:disabled) { cursor: default; color: var(--secondary) }
  input[type=checkbox] { margin: 0; width: 16px; height: 16px; accent-color: var(--accent) }
  .window { padding-top: 15px; border-top: 1px solid var(--line); margin-top: 16px }
  #interaction-hint { margin: 2px 0 0 24px }
  footer {
    justify-content: flex-end;
    flex-wrap: wrap;
    padding: 12px 23px;
    border-top: 1px solid var(--line);
    background: var(--footer);
  }
  footer p { color: var(--alert); margin: 0; width: 100% }
  button { cursor: pointer; min-width: 75px; padding: 6px 14px; font-weight: 500 }
  button[type=submit] { background: var(--accent); color: var(--action); border-color: var(--accent) }
  .clear, .locate { color: var(--accent); font-size: 12px }
  .locate { display: flex; align-items: center; gap: 5px; padding: 5px 9px }
  .clear { border: none; background: transparent; padding: 3px 0; text-decoration: underline; text-underline-offset: 2px }
  svg { width: 14px; fill: none; stroke: currentColor; stroke-width: 1.5 }
  button:enabled:hover { filter: brightness(.93) }
  :disabled { cursor: default; opacity: .7 }
  :focus-visible, input[type=time]:focus-within { outline: 2px solid var(--accent); outline-offset: 2px }
  @media (max-width: 380px) {
    fieldset, footer { padding-inline: 15px }
    .pair { gap: 8px }
    select { padding-inline: 5px }
  }
</style>
