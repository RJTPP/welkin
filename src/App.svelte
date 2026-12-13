<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { invoke, isTauri } from '@tauri-apps/api/core'
  import { listen, type UnlistenFn } from '@tauri-apps/api/event'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { attachWindow } from './renderer/window'
  import { skyLabel } from './scene/time'
  import { defaultSettings, startupSettings, readSettings, needsSetup, type Appearance } from './settings'
  import { dispatchKey } from './shortcuts'
  import Preview from './Preview.svelte'
  import Settings from './Settings.svelte'

  const desktop = isTauri() ? getCurrentWindow() : null
  const lab = import.meta.env.DEV && !desktop
  const panel = desktop ? desktop.label === 'settings' : new URLSearchParams(location.search).has('settings')
  let canvas = $state<HTMLCanvasElement>()
  let modal = $state<HTMLDialogElement>()
  let editing = $state(false)
  let failure = $state('')
  let notice = $state('')
  let settings = $state.raw(startupSettings)
  let saved = startupSettings
  let appearance: Appearance | undefined
  function previewAppearance(value?: Appearance) {
    appearance = value
    const next = value ? { ...saved, ...value } : saved
    settings = next
    scene?.configure(next)
  }
  let scene = $state.raw<ReturnType<typeof attachWindow>>()
  let clickThrough = $state(false)
  let overArt = $state(false)
  let focused = $state(false)
  let interactionRevision = 0
  const faded = $derived(settings.fadeOnHover && overArt && !focused && !clickThrough && !editing && !notice && !failure)
  let revision = 0
  let preview = $state.raw<Date>()
  let now = $state.raw(new Date())
  const instant = $derived(preview ?? now)
  const time = $derived(new Intl.DateTimeFormat(undefined, {
    hour: 'numeric', minute: '2-digit', timeZone: settings.timeZone || undefined,
  }).format(instant))
  const label = $derived(skyLabel(instant, settings))

  async function refreshInteraction() {
    if (!desktop) return
    const id = ++interactionRevision
    try {
      const state = await invoke<{ available: boolean; enabled: boolean }>('interaction_state')
      if (id !== interactionRevision) return
      clickThrough = state.enabled
      overArt = false
    } catch {
      notice = 'Could not check window interaction.'
    }
  }

  function restoreOpacity() { overArt = false }

  function hover(event: PointerEvent) {
    if (event.buttons || clickThrough || !settings.fadeOnHover || !canvas) return
    // Leave edge resizing and the control strip at full opacity.
    const { offsetX: x, offsetY: y } = event
    overArt = Math.min(x, y, canvas.clientWidth - x, canvas.clientHeight - y) > 9
  }

  // The OS stops delivering pointer events during click-through. A new
  // entry or focus can therefore recover from a missed menu notification.
  function recheckInteraction() {
    if (clickThrough) void refreshInteraction()
  }

  async function drag(event: PointerEvent) {
    restoreOpacity()
    if (clickThrough) await refreshInteraction()
    if (desktop && !clickThrough && event.button === 0) {
      void desktop.startDragging().catch(() => { notice = 'Could not move the window.' })
    }
  }

  $effect(() => {
    if (!desktop || panel) return
    void invoke('set_faded', { faded, opacity: settings.opacity, clickThrough }).catch(() => { notice = 'Could not change window opacity.' })
  })

  async function configure() {
    // A settings notification can arrive while the initial read is in flight.
    const current = ++revision
    try {
      const next = import.meta.env.VITE_BENCHMARK === '1' ? defaultSettings : await readSettings()
      if (!scene || current !== revision) return
      saved = next
      previewAppearance(appearance)
      notice = ''
      if (desktop) {
        await desktop.setAlwaysOnTop(next.alwaysOnTop).catch(() => {
          if (current === revision) notice = 'Could not change window priority.'
        })
      }
    } catch {
      if (current === revision) notice = 'Could not load settings.'
    }
  }

  function changePreview(date?: Date, seconds?: number) {
    preview = date
    scene?.preview(date, seconds)
  }

  async function showSettings() {
    if (desktop) {
      await invoke('open_settings').catch(() => { notice = 'Could not open settings.' })
    } else {
      editing = true
      await tick()
      modal?.showModal()
    }
  }

  function browserPreview(value?: Appearance) {
    previewAppearance(value)
    if (!value) void configure()
  }

  function closeSettings(saved: boolean) {
    if (desktop) {
      return desktop.destroy()
    } else if (panel) {
      location.search = ''
    } else {
      previewAppearance()
      modal?.close()
      if (saved) void configure()
    }
  }

  onMount(() => {
    if (panel || !canvas) return
    scene = attachWindow(canvas, message => { failure = message })
    const listeners: UnlistenFn[] = []
    async function connect() {
      if (desktop) {
        try {
          listeners.push(await listen<Appearance>('welkin:preview', event => previewAppearance(event.payload)))
          for (const [event, callback] of [
            ['welkin:preview-end', () => { previewAppearance(); void configure() }],
            ['welkin:settings', () => void configure()],
            ['welkin:interaction', () => void refreshInteraction()],
            ['welkin:command-error', () => { notice = 'Could not change settings.' }],
            ['welkin:interaction-error', () => { notice = 'Interaction restored. Could not save the change.' }],
          ] as const) {
            const stop = await listen(event, callback)
            if (!scene) return stop()
            listeners.push(stop)
          }
        } catch {
          await Promise.all([configure(), refreshInteraction()])
          notice = 'Reopen Welkin to apply new settings.'
          return
        }
      }
      await Promise.all([configure(), refreshInteraction()])
    }
    void connect().then(async () => {
      if (desktop && scene && import.meta.env.VITE_BENCHMARK !== '1' && await needsSetup()) await invoke('offer_setup')
    }).catch(() => { notice = 'Open Settings to configure your sky.' })
    function reveal() {
      restoreOpacity()
      if (!document.hidden) void refreshInteraction()
    }
    if (desktop) window.addEventListener('keydown', dispatchKey)
    window.addEventListener('focus', recheckInteraction)
    window.addEventListener('pointerenter', recheckInteraction, true)
    window.addEventListener('resize', restoreOpacity)
    document.addEventListener('visibilitychange', reveal)

    let timer: number | undefined
    function updateClock() {
      clearTimeout(timer)
      if (document.hidden) return
      now = new Date()
      // The static fallback has no rendering loop or native status poll.
      // Keep its placement reachable if the Dock moves without a notification.
      if (failure && desktop) void invoke('ambient_state').catch(() => {})
      timer = window.setTimeout(updateClock, 60_000 - Date.now() % 60_000)
    }
    updateClock()
    document.addEventListener('visibilitychange', updateClock)
    window.addEventListener('pageshow', updateClock)
    if (desktop) {
      // Keep these hints independent of preference notifications. The
      // renderer still polls and the clock still ticks if registration fails.
      void listen<boolean>('welkin:ambient', ({ payload: clockChanged }) => {
        if (!scene) return
        if (clockChanged) updateClock()
        scene.ambientChanged(clockChanged)
      }).then(stop => {
        if (scene) listeners.push(stop)
        else stop()
      }).catch(() => {})
    }
    return () => {
      listeners.forEach(stop => stop())
      window.removeEventListener('keydown', dispatchKey)
      window.removeEventListener('focus', recheckInteraction)
      window.removeEventListener('pointerenter', recheckInteraction, true)
      window.removeEventListener('resize', restoreOpacity)
      document.removeEventListener('visibilitychange', reveal)
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', updateClock)
      window.removeEventListener('pageshow', updateClock)
      scene?.dispose()
      scene = undefined
    }
  })
</script>

{#if panel}
  <main class="panel"><Settings close={closeSettings}/></main>
{:else}
  <main class:lab>
    <section style:opacity={!desktop ? settings.opacity / 100 * (faded ? 0.42 : 1) : undefined} aria-label="Welkin" class:failed={!!failure} class:passive={clickThrough} class:faded>
      <canvas bind:this={canvas} aria-label={'Illustrated river city · ' + label + ' · ' + time}
        onpointermove={hover} onpointerleave={restoreOpacity} onpointercancel={restoreOpacity}
        onpointerdown={drag}></canvas>
      {#if settings.clock !== 'hidden'}
        <time class:always={settings.clock === 'always'} datetime={instant.toISOString()}>{time}</time>
      {/if}
      {#if failure || notice}<p role="status">{failure || notice}</p>{/if}
      <div class="actions" inert={clickThrough}
        onfocusin={() => focused = true} onfocusout={() => focused = false}>
        <button type="button" title="Settings" aria-label="Settings" onclick={showSettings}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 8h3m6 0h9M3 16h9m6 0h3"/>
            <circle cx="9" cy="8" r="2.7"/><circle cx="15" cy="16" r="2.7"/>
          </svg>
        </button>
        {#if desktop}
          <button type="button" title="Hide window" aria-label="Hide window" onclick={() => desktop?.close()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>
          </button>
        {/if}
      </div>
    </section>
    {#if lab && scene}<Preview animate={settings.motion} change={changePreview} motionSeconds={scene.motionSeconds} />{/if}
  </main>
  {#if editing}
    <dialog oncancel={e => e.preventDefault()} bind:this={modal} aria-label="Welkin settings" onclose={() => editing = false}>
      <Settings close={closeSettings} preview={browserPreview} previewDate={preview}/>
    </dialog>
  {/if}
{/if}

<style>
  main {
    display: grid;
    height: 100dvh;
    color: #fff8ec;
    background: #18213e;
    font: 14px system-ui, sans-serif;
  }
  .panel { height: auto; min-height: 100dvh; background: #fcf6ea }
  .lab section.faded { opacity: .42 }
  .lab section { transition: opacity 160ms ease-out }
  .lab {
    box-sizing: border-box;
    height: auto;
    min-height: 100dvh;
    padding: 24px 0;
    justify-content: center;
    align-content: center;
    grid-template-columns: min(92vw, max(300px, 145dvh - 220px), 960px);
    gap: 25px;
    background: radial-gradient(ellipse at 55% 20%, #fffaee, #f4e7d3 85%);
    color: #433124;
  }
  section { position: relative; overflow: hidden; container-type: inline-size; user-select: none }
  .lab section {
    aspect-ratio: 3 / 2;
    border-radius: 10px;
    box-shadow: 0 2px 5px #40260c40, 0 12px 32px #4228012b;
  }
  canvas { position: absolute; width: 100%; height: 100% }
  .failed { background: url('/master-02.png') center / cover }
  .failed canvas { opacity: 0 }
  time, .actions { position: absolute; transition: opacity 200ms ease-out; opacity: 0 }
  time {
    color: #fff8ec;
    pointer-events: none;
    inset: auto auto 0 0;
    padding: 4cqw 6cqw 3cqw 4cqw;
    background: radial-gradient(ellipse at bottom left, #100b10b8, transparent 72%);
    font: 400 clamp(17px, 5.7cqw, 38px)/1.1 Georgia, serif;
    letter-spacing: -.02em;
    text-shadow: 0 1px 4px #100b10;
  }
  .actions {
    top: clamp(6px, 2.6cqw, 16px);
    right: clamp(6px, 2.6cqw, 16px);
    display: flex;
    border: 1px solid #51371d4d;
    border-radius: 8px;
    color: #291c19;
    background: #fff8eaf0;
    overflow: hidden;
  }
  button {
    display: grid;
    place-items: center;
    width: clamp(26px, 6.5cqw, 36px);
    aspect-ratio: 1;
    background: transparent;
    color: inherit;
    border: none;
    cursor: pointer;
    padding: 0;
  }
  button:hover, button:focus-visible { background: #6f401d28 }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: -3px }
  svg { width: 56%; stroke: currentColor; stroke-linecap: round; stroke-width: 1.8; fill: none }
  section:not(.passive):is(:hover,:focus-within) :is(.actions,time), time.always { opacity: 1 }
  .passive .actions, .passive time:not(.always) { opacity: 0 }
  @media (prefers-color-scheme: dark) {
    .actions { color: #fff7eb; background: #191522eb; border-color: #fff5df38 }
    button:hover, button:focus-visible { background: #fff5df38 }
    .panel, dialog { background: #20232c }
    .lab { background: radial-gradient(ellipse at 55% 20%, #302e37, #171a23 85%); color: #faf2e4 }
  }
  @media (hover: none) { .actions, time { opacity: 1 } }
  @media (prefers-reduced-motion: reduce) { time, .actions, .lab section { transition: none } }
  p {
    position: absolute;
    margin: 0;
    inset: 3cqw auto auto 3cqw;
    padding: 5px 9px;
    max-width: 55%;
    color: white;
    font-size: 12px;
    border-radius: 6px;
    background: #181529cf;
  }
  dialog {
    color-scheme: light dark;
    padding: 0;
    width: min(430px, 94vw);
    max-height: 92dvh;
    background: #fcf6ea;
    border: none;
    border-radius: 13px;
    box-shadow: 0 12px 48px #10090b5c;
  }
  dialog::backdrop { background: #20122172 }
</style>
