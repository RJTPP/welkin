<script lang="ts">
  import { commands, dispatchKey, globalActions, recordKey } from './shortcuts'
  import About from './About.svelte'
  import { locationRequest } from './location'
  import { onMount, untrack, tick } from 'svelte'
  import { invoke, isTauri } from '@tauri-apps/api/core'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { civilDate, effectiveHemisphere, paintingFor, seasons } from './scene/calendar'
  import { daylightSummary } from './scene/time'
  import { emit, listen, type UnlistenFn } from '@tauri-apps/api/event'
  import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
  import { NewerSettings, defaultSettings, readSettings, appearance, completeSetup, sanitizeSettings, type Appearance, saveSettings, validateSettings } from './settings'

  let { close, preview, previewDate }: { previewDate?: Date; preview?: (value?: Appearance) => void; close: (saved: boolean) => void | Promise<void> } = $props()
  const native = isTauri()
  const systemZone = $derived.by(() => { now.getTime(); return Intl.DateTimeFormat().resolvedOptions().timeZone })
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
  let readOnly = $state(false)
  let updateDialog = $state<HTMLDialogElement>()
  let installing = $state(false)
  let saving = $state(false)
  let message = $state('')

  const sections = ['General', 'Location & Time', 'Appearance', 'Window', ...(native ? ['Shortcuts','About'] : [])]
  let bindings = $state(['',''])
  let originalKeys = $state.raw(['',''])
  let conflict = $state<boolean[]>([])
  let available = $state(false)
  let recording = $state(-1)
  let keyError = $state('')
  let quitting = $state(false)
  const editedKeys = $derived(bindings.some((key,i) => key !== originalKeys[i]))

  // Native check items toggle on click, even if the active mode is selected
  // again or a modal dialog prevents a change. Reassert the current draft.
  let menuRevision = $state(0)
  $effect(() => {
    void menuRevision
    if (native && !loading && !closing) {
      void invoke('preview_menu', { clock: draft.clock, top: draft.alwaysOnTop }).catch(() => undefined)
    }
  })

  function changeCommand(action: string) {
    menuRevision++
    if (saving || installing || updateDialog?.open || readOnly || closing || loading || welcome || confirmClose?.open) return
    if (action === 'clock') {
      section = 'Appearance'
      draft.clock = draft.clock === 'hover' ? 'always' : draft.clock === 'always' ? 'hidden' : 'hover'
    } else if (action === 'clock-hover' || action === 'clock-always' || action === 'clock-hidden') {
      section = 'Appearance'
      draft.clock = action === 'clock-hover' ? 'hover' : action === 'clock-always' ? 'always' : 'hidden'
    } else if (action === 'top') {
      section = 'Window'
      draft.alwaysOnTop = !draft.alwaysOnTop
    }
  }
  let content = $state<HTMLFieldSetElement>()
  let saveButton = $state<HTMLButtonElement>()
  $effect(() => {
    if (section && content) content.scrollTop = 0
  })
  let section = $state('General')
  let welcome = $state(native && new URLSearchParams(location.search).has('welcome'))
  let baseline = $state.raw(defaultSettings)
  let size = $state(0)
  let resizing = $state(false)
  let closing = $state(false)
  let hintTimer: ReturnType<typeof setTimeout>
  let savedHint = $state(false)
  let confirmClose = $state<HTMLDialogElement>()
  let now = $state(new Date())
  const hemisphere = $derived(effectiveHemisphere(draft.hemisphere, baseline.latitude))
  const currentSeason = $derived(paintingFor(civilDate(previewDate ?? now, baseline.timeZone), draft.season, hemisphere, baseline.latitude))
  const value = $derived({
    ...draft,
    latitude: draft.latitude ?? null, longitude: draft.longitude ?? null,
    timeZone: draft.timeZone.trim(),
    sunrise: override ? draft.sunrise : '', sunset: override ? draft.sunset : '',
  })
  const validation = $derived(override && (!value.sunrise || !value.sunset)
    ? 'Choose both sunrise and sunset.' : validateSettings(value))
  const summary = $derived(validation ? null : daylightSummary(now, value))
  const dirty = $derived(editedKeys || !!validation || JSON.stringify(value) !== JSON.stringify(baseline)
    || size !== 0 || pendingInteraction || clickThrough !== initialClickThrough
    || (initialAutostart !== undefined && autostart !== initialAutostart))

  $effect(() => {
    if (loading || welcome || closing) return
    const paint = appearance(draft)
    if (native) void emit('welkin:preview', paint).catch(() => { message = 'Preview unavailable.' })
    else untrack(() => preview?.(paint))
  })

  async function resize(percent: number, commit = false) {
    resizing = true
    try {
      await invoke('preview_size', { percent, commit })
      size = commit ? 0 : percent
    } finally {
      resizing = false
    }
  }

  async function chooseSetup(choice: 'manual' | 'location' | 'skip') {
    welcome = false
    if (choice === 'skip') return dismiss()
    section = 'Location & Time'
    if (choice === 'location') lookup.start()
  }

  // The menu can restore interaction while Settings is open. Keep this
  // switch separate from the draft so saving other options respects recovery.
  async function refreshInteraction(preserveDraft = false) {
    const revision = ++interactionRevision
    canChangeInteraction = false
    try {
      const state = await invoke<{ available: boolean; enabled: boolean; pending: boolean }>('interaction_state')
      if (revision !== interactionRevision) return
      pendingInteraction = state.pending
      initialClickThrough = state.enabled
      if (!preserveDraft) clickThrough = state.enabled
      canChangeInteraction = state.available && !!unlisten
    } catch {
      // Other preferences remain usable even if the menu is unavailable.
    }
  }

  let clock: ReturnType<typeof setTimeout>
  function refreshTime() {
    lookup.resume()
    clearTimeout(clock)
    now = new Date()
    if (!document.hidden) clock = setTimeout(refreshTime, 60_000 - now.getTime() % 60_000)
  }

  onMount(() => {
    let disposed = false
    const capture = native ? listen<string>('welkin:capture', e => {
      if (recording >= 0) acceptKey(e.payload)
    }).catch(() => undefined) : undefined
    const command = native ? listen<string>('welkin:command', e => changeCommand(e.payload)).catch(() => undefined) : undefined
    const quit = native ? listen('welkin:quit', () => {
      if (saving || installing || closing || updateDialog?.open || confirmClose?.open) return
      recording = -1
      quitting = true
      requestClose()
    }).catch(() => undefined) : undefined
    const preset = native ? listen('welkin:preset', () => { size = 0 }).catch(() => undefined) : undefined
    const wake = native ? listen('welkin:ambient', () => { if (!disposed) refreshTime() }).catch(() => undefined) : undefined
    refreshTime()
    const onClose = native ? getCurrentWindow().onCloseRequested(e => {
      e.preventDefault()
      if (closing) return
      requestClose()
    }).catch(() => undefined) : undefined
    async function init() {
      try {
        baseline = await readSettings()
        draft = { ...baseline }
        override = Boolean(draft.sunrise)
      } catch (error) {
        readOnly = error instanceof NewerSettings
        message = readOnly && error instanceof Error ? error.message : 'Could not load settings. Saving will replace them.'
      }
      if (native) {
        const stop = await listen('welkin:interaction-restored', () => void refreshInteraction())
          .catch(() => undefined)
        if (disposed) return stop?.()
        unlisten = stop
        await refreshInteraction()
        try {
          const [keys, inactive] = await invoke<[string[],boolean[]]>('bindings')
          originalKeys = keys
          bindings = [...keys]
          conflict = inactive
          available = true
        } catch {
          available = false
        }
        if (import.meta.env.PROD) {
          initialAutostart = await isEnabled().catch(() => undefined)
          autostart = initialAutostart ?? false
        }
      }
      loading = false
    }
    void init()
    return () => {
      clearTimeout(hintTimer)
      clearTimeout(clock)
      void onClose?.then(stop => stop?.())
      preview?.()
      lookup.cancel()
      void capture?.then(stop => stop?.())
      void command?.then(stop => stop?.())
      void quit?.then(stop => stop?.())
      void preset?.then(stop => stop?.())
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


  function requestClose() {
    if (saving || installing || closing || updateDialog?.open || confirmClose?.open) return
    if (dirty) confirmClose?.showModal()
    else dismiss()
  }

  function dismiss() {
    if (saving || installing) return
    lookup.cancel()
    void finish(false)
  }

  $effect(() => {
    if (native) void invoke('capture_binding', { active: recording >= 0 }).catch(() => {})
  })

  function acceptKey(key?: string) {
    if (!key) keyError = 'Use Control and Command with a letter or number.'
    else if (key === bindings[1-recording]) keyError = 'Choose different shortcuts for each action.'
    else {
      bindings[recording] = key
      keyError = ''
      recording = -1
    }
  }

  function keydown(event: KeyboardEvent) {
    if (event.isComposing || installing || updateDialog?.open || confirmClose?.open) return
    if (recording >= 0) {
      if (event.key === 'Tab') { recording = -1; return }
      event.preventDefault()
      if (event.key === 'Escape') { recording = -1; keyError = ''; return }
      if (['Meta','Control','Alt','Shift'].includes(event.key)) return
      const key = recordKey(event)
      acceptKey(key)
      return
    }
    const cmd = !event.ctrlKey && event.metaKey && !event.altKey && !event.shiftKey
    if (event.key === 'Escape' || (cmd && event.key === 'w')) {
      event.preventDefault()
      requestClose()
    } else if (cmd && event.key === 's') {
      event.preventDefault()
      if (dirty && !event.repeat) void apply(false)
    } else if (native) dispatchKey(event)
  }

  async function apply(exit: boolean) {
    if (readOnly || installing || resizing || loading || saving || locating || welcome || closing) return
    if (!dirty) {
      if (exit) await finish(false)
      return
    }
    locationMessage = ''
    message = validation
    if (message) {
      section = 'Location & Time'
      return
    }
    const focused = document.activeElement
    const scroll = content?.scrollTop ?? 0
    const previousSection = section
    saving = true
    savedHint = false
    try {
      let failure = 'Could not save preferences. Please retry.'
      try {
        const result = await saveSettings(value)
        baseline = sanitizeSettings(value)
        draft = { ...baseline }
        if (!native) preview?.()
        if (result === 'refresh-needed') {
          message = 'Preferences saved. Reopen Welkin to refresh the scene. Other changes are pending.'
          return
        }
        if (size) {
          failure = 'Preferences saved. Could not apply the window size.'
          await resize(size, true)
        }
      } catch {
        message = failure
        return
      }
      if (pendingInteraction && !canChangeInteraction) {
        message = 'Preferences saved. Reopen Settings to retry saving click-through.'
        return
      }
      if (canChangeInteraction && (pendingInteraction || clickThrough !== initialClickThrough)) {
        const enabled = clickThrough
        try {
          await invoke('set_click_through', { enabled })
          pendingInteraction = false
          initialClickThrough = enabled
        } catch {
          await refreshInteraction(true)
          message = pendingInteraction
            ? 'Click-through is off for this session. Save again to keep it off after restart. Login was unchanged.'
            : 'Preferences saved. Could not update click-through. Login was unchanged.'
          return
        }
      }
      if (native && initialAutostart !== undefined && initialAutostart !== autostart) {
        try {
          await (autostart ? enable() : disable())
          initialAutostart = autostart
        } catch {
          message = 'Settings saved, but the login option could not be changed.'
          return
        }
      }
      if (editedKeys) {
        try {
          await invoke('bindings',{keys:[...bindings]})
          originalKeys = [...bindings]
          conflict = []
          keyError = ''
        } catch (error) {
          section = 'Shortcuts'
          message = 'Other settings applied. ' + (typeof error === 'string' ? error : 'Could not save shortcuts.')
          return
        }
      }
      if (exit) await finish(true)
      else {
        savedHint = true
        clearTimeout(hintTimer)
        hintTimer = setTimeout(() => { savedHint = false }, 2200)
      }
    } finally {
      saving = false
      await tick()
      if (!closing && content && previousSection === section) {
        content.scrollTop = scroll
        const target = focused instanceof HTMLElement && focused.isConnected && !focused.matches(':disabled')
          ? focused : saveButton
        target?.focus({ preventScroll: true })
      }
    }
  }

  let rememberSetup = untrack(() => welcome)
  async function finish(saved: boolean) {
    if (closing) return
    closing = true
    try {
      if (rememberSetup && !saved) {
        rememberSetup = false
        try {
          await completeSetup()
        } catch {
          quitting = false
          closing = false
          message = 'Could not remember setup. Choose Cancel to close anyway. Setup may return next time.'
          return
        }
      }
      if (quitting) await invoke('confirm_quit')
      else await close(saved)
    } catch {
      quitting = false
      closing = false
      message = 'Could not finish closing Settings. Try again.'
    }
  }
</script>

<svelte:window onfocus={refreshTime} onblur={() => recording = -1} onkeydown={keydown} />
<svelte:document onvisibilitychange={refreshTime} />

<form aria-label="Welkin settings" novalidate onsubmit={event => { event.preventDefault(); void apply(false) }}>
  {#if !welcome}
    <nav class:desktop={native} aria-label="Settings sections">
      {#each sections as item}
        <button type="button" disabled={installing || saving} aria-pressed={section === item}
          onclick={() => { section = item }}>{item}</button>
      {/each}
    </nav>
  {/if}
  <fieldset bind:this={content} disabled={loading || saving || installing || (readOnly && section !== 'About')}>
    {#if welcome}
      <div class="scape"></div>
      <h2>Welcome to Welkin</h2>
      <p>Welkin calculates sunrise and sunset on this Mac using your approximate location. You can also keep the default 06:00–18:00 day.</p>
      <div class="choices">
        <button type="button" class="primary" onclick={() => chooseSetup('location')}>Use approximate location</button>
        <button type="button" onclick={() => chooseSetup('manual')}>Enter manually</button>
        <button type="button" onclick={() => chooseSetup('skip')}>Keep default hours</button>
      </div>
    {:else if section === 'About'}
      <About {dirty} bind:confirm={updateDialog} blocked={readOnly || resizing || locating || saving || installing}
        lock={value => installing = value} apply={async () => {
          await apply(false)
          await tick()
          return !dirty && !message && section === 'About' && !closing
        }}/>
    {:else if section === 'General'}
      <div class="scape"></div>
      <h2>Your sky today</h2>
      {#if summary}
        <p>{summary.source} · {value.timeZone || systemZone}</p>
        <div class="times"><div>Sunrise<strong>{summary.rise}</strong></div>
          <div>Sunset<strong>{summary.set}</strong></div></div>
      {:else}
        <p>{validation}</p>
      {/if}
      <button class="clear" type="button" onclick={() => section = 'Location & Time'}>Edit daylight hours →</button>
      {#if native}
        <label class="option">
          <input type="checkbox" disabled={initialAutostart === undefined} bind:checked={autostart} />
          Open at login{initialAutostart === undefined && !loading ? ' (unavailable)' : ''}
        </label>
      {/if}
    {:else if section === 'Location & Time'}
    <div class="heading">
      <h2>Local sky</h2>
      {#if native}
        <button type="button" class="locate" onclick={() => locating ? lookup.cancel() : lookup.start()}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="6.6"/><circle cx="10" cy="10" r="2"/>
            <path d="M10 0v5m0 10v5M0 10h5m10 0h5"/>
          </svg>
          {locating ? 'Cancel request' : 'Use approximate location'}
        </button>
      {/if}
    </div>
    <p>Welkin calculates the sky offline on this Mac. One-time lookups use one decimal place. Manual entries keep up to two.</p>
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


      {#if override && hasCoordinates}<p>Manual hours control daylight. Coordinates still guide the moon.</p>{/if}
      {#if summary}<p>{summary.source} · {summary.rise} – {summary.set} · {value.timeZone || systemZone}</p>{/if}
    {:else if section === 'Appearance'}
      <h2>Appearance</h2>
      <p>Preview changes on the scene before applying them.</p>
      <label>Season
        <select bind:value={draft.season}>
          <option value="automatic">Automatic</option>
          {#each seasons as season}
            <option value={season}>{season[0].toUpperCase() + season.slice(1)}</option>
          {/each}
          <option value="original">Original</option>
        </select>
      </label>
      {#if draft.season === 'automatic'}
        <label>Hemisphere
          <select bind:value={draft.hemisphere}>
            <option value="automatic">Automatic</option>
            <option value="north">North</option>
            <option value="south">South</option>
          </select>
        </label>
        <p>Now showing {currentSeason} · {hemisphere === 'north' ? 'Northern' : 'Southern'} Hemisphere.
          {#if draft.hemisphere === 'automatic' && !baseline.latitude}Defaults to North without a latitude or at the equator.{/if}
        </p>
      {/if}
      <label>Clock
        <select bind:value={draft.clock}>
          <option value="hover">Show on hover</option>
          <option value="always">Always visible</option>
          <option value="hidden">Hidden</option>
        </select>
      </label>
      <label class="zone">Opacity · {draft.opacity}%
        <input type="range" min="40" max="100" step="5" bind:value={draft.opacity}/>
      </label>
      <label class="option"><input type="checkbox" bind:checked={draft.motion}/> Animate the scene</label>
      <label class="option"><input type="checkbox" disabled={!draft.motion || draft.season === 'original'} bind:checked={draft.particles}/> Seasonal particles</label>
      <p>Petals, fireflies after daylight fades, leaves or light snow. Choose a season to see them.</p>
      <label class="option"><input type="checkbox" disabled={!draft.motion} bind:checked={draft.passing}/> Passing details</label>
      <p>Birds, steam, bridge lights or a shooting star after 8–20 minutes of quiet.</p>
      <p>Reduce Motion always takes priority. The sky still follows the time.</p>
      <h3>Holiday decorations</h3>
      <label class="option"><input type="checkbox" bind:checked={draft.christmas}/> Christmas</label>
      <p>A miniature tree beside the mug from December 20 to 26.</p>
      <label class="option"><input type="checkbox" bind:checked={draft.lunarNewYear}/> Lunar New Year</label>
      <p>A lantern and red envelope for seven days, starting three days before Lunar New Year (2026–2036).</p>
    {:else if section === 'Shortcuts'}
      <h2>Global shortcuts</h2>
      <p>These work in other apps too. You can also restore interaction from the menu bar.</p>
      {#if available}
        <p>Choose Record, then press Control + Command and a letter or number. Escape cancels.</p>
        {#each globalActions as action,i}
          <div class="binding">
            <strong>{action}</strong>
            {#if conflict[i]}<p role="alert">The saved shortcut for {action} is unavailable. Change it or clear it, then Apply.</p>{/if}
            <span id={'binding-' + i} class="sr-only" role="status">
              {recording === i ? 'Press keys now. Escape cancels.' : bindings[i]?.replaceAll('+',' + ') || 'Unassigned'}
            </span>
            <button type="button" aria-label={'Record ' + action} aria-describedby={'binding-' + i}
              onblur={() => recording = -1}
              onclick={e => { e.currentTarget.focus(); recording = i; keyError = '' }}>
              {recording === i ? 'Press keys…' : bindings[i]?.replaceAll('+',' + ') || 'Record'}
            </button>
            <button type="button" disabled={!bindings[i]} aria-label={'Clear ' + action}
              onclick={() => { bindings[i] = ''; keyError = '' }}>Clear</button>
          </div>
        {/each}
        <button type="button" class="clear" onclick={() => { bindings = ['','']; keyError = '' }}>Reset shortcuts</button>
        {#if keyError}<p role="alert">{keyError}</p>{/if}
      {:else}
        <p>Global shortcuts are unavailable here.</p>
      {/if}
      <h2>While using Welkin</h2>
      {#each Object.entries(commands) as [key,entry]}
        <div class="binding"><span>{entry[1]}</span><kbd>⌘{key.toUpperCase()}</kbd></div>
      {/each}
      <div class="binding"><span>Apply changes</span><kbd>⌘S</kbd></div>
      <div class="binding"><span>Close Settings</span><kbd>⌘W or Escape</kbd></div>
    {:else if section === 'Window'}
      <h2>Window</h2>
      {#if native}
        <label class="zone">Size
          <select disabled={resizing} value={size} onchange={e => {
            void resize(Number(e.currentTarget.value)).catch(() => { message = 'Could not preview size.' })
          }}>
            <option value={0}>Current size</option>
            <option value={100}>100% · 480 × 320</option>
            <option value={70}>70% · 336 × 224</option>
            <option value={50}>50% · 240 × 160</option>
          </select>
        </label>
      {/if}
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
          Hover actions and fading pause. Choose <strong>Restore Interaction</strong> in the Welkin menu bar to use the window again.
        {:else}
          Send clicks to the app behind Welkin. Use <strong>Restore Interaction</strong> in the menu bar to undo.
        {/if}
      </p>

      {/if}
    {/if}
  </fieldset>

  <footer>
    {#if locationMessage}<p role="status">{locationMessage}</p>{/if}
    {#if message}<p role="alert">{message}</p>
    {:else if savedHint && !dirty}<p role="status">Settings applied</p>{/if}
    {#if !welcome}
      <button type="button" disabled={saving || installing} onclick={dismiss}>Cancel</button>
      <button type="submit" disabled={installing || readOnly || !dirty || resizing || saving || locating || loading}>Apply</button>
      <button bind:this={saveButton} type="button" class="primary" disabled={installing || readOnly || resizing || saving || locating || loading} onclick={() => apply(true)}>
        {saving ? 'Saving…' : 'Save & Close'}
      </button>
    {/if}
  </footer>
</form>

<dialog bind:this={confirmClose} aria-label="Discard changes" oncancel={() => quitting = false}>
  <h2>Discard changes?</h2>
  <p>Your last applied settings will be kept.</p>
  <button onclick={() => { quitting = false; confirmClose?.close() }}>Keep editing</button>
  <button onclick={() => { confirmClose?.close(); dismiss() }}>{quitting ? 'Discard and quit' : 'Discard'}</button>
</dialog>

<style>
  form, dialog {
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

    background: var(--surface);
    color: var(--text);
    font: 13px/1.4 system-ui, sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    form, dialog {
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
  form { display: flex; flex-direction: column; height: 100dvh }
  :global(dialog) form { height: min(580px, 92dvh) }
  dialog { border: 1px solid var(--line); border-radius: 12px; padding: 20px }
  dialog::backdrop { background: #14132155 }
  .sr-only { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden }
  .binding { position: relative; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 8px 0 }
  .clear + h2 { margin-top: 16px }
  .binding strong { width: 100% }
  kbd { margin-left: auto }
  nav { display: flex; gap: 4px; flex-wrap: wrap; padding: 10px 12px; border-bottom: 1px solid var(--line) }
  nav.desktop { display: grid; grid-template-columns: 1fr 1.25fr 1fr }
  nav button { font-size: 12px; background: transparent; border: none; min-width: 0; padding: 6px 8px }
  nav button[aria-pressed=true] { background: var(--accent); color: var(--action) }
  fieldset { flex: 1; position: relative }
  .scape { height: clamp(72px, 23vh, 156px); border-radius: 9px; background: url('/master-02.png') center 55% / cover; margin-bottom: 18px }
  .times { display: flex; margin: 14px 0; padding: 14px 0; border-block: 1px solid var(--line); color: var(--secondary) }
  .times div { flex: 1 }
  .times strong { display: block; color: var(--text); font: 24px/1.4 Georgia,serif }
  .choices { display: grid; gap: 8px; margin-top: 20px }
  input { accent-color: var(--accent) }
  footer p[role=status] { color: var(--secondary) }
  footer button:first-of-type { margin-right: auto }
  fieldset { margin: 0; padding: 18px 23px; border: 0; min-width: 0; min-height: 0; overflow: auto }
  h2 { font: 23px/1.2 Georgia, serif; letter-spacing: -.025em; margin: 0 }
  .heading, .hint, footer { display: flex; align-items: center; justify-content: space-between; gap: 8px }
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
  button.primary { background: var(--accent); color: var(--action); border-color: var(--accent) }
  .heading { flex-wrap: wrap }
  .clear, .locate { color: var(--accent); font-size: 12px }
  .locate { display: flex; align-items: center; gap: 5px; padding: 5px 9px }
  .clear { border: none; background: transparent; padding: 3px 0; text-decoration: underline; text-underline-offset: 2px }
  svg { width: 14px; fill: none; stroke: currentColor; stroke-width: 1.5 }
  button:enabled:hover { filter: brightness(.93) }
  :disabled { cursor: default; opacity: .7 }
  :focus-visible, input[type=time]:focus-within { outline: 2px solid var(--accent); outline-offset: 2px }
  @media (max-height: 410px) {
    nav { padding-block: 6px }
    nav button { padding-block: 4px }
    fieldset { padding-block: 12px }
    footer { padding-block: 8px }
    .scape { display: none }
    .times { margin: 8px 0; padding: 8px 0 }
  }
  @media (max-width: 380px) {
    fieldset, footer { padding-inline: 15px }
    .pair { gap: 8px }
    select { padding-inline: 5px }
  }
</style>
