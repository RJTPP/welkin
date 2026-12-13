<script lang="ts">
  import icon from '../src-tauri/icons/icon.png?inline'
  import { onMount } from 'svelte'
  import { Channel, invoke } from '@tauri-apps/api/core'

  let { dirty, apply, blocked, lock, confirm = $bindable() }: {
    confirm?: HTMLDialogElement
    dirty: boolean
    apply: () => Promise<boolean>
    blocked: boolean
    lock: (value: boolean) => void
  } = $props()
  let version = $state('')
  let build = $state('')
  let enabled = $state(false)
  let offer = $state<[string,string]>()
  let status = $state('')
  let busy = $state(false)
  let verified = $state(false)
  let discard = $state(false)
  let generation = 0

  onMount(() => {
    void invoke<[string,string,boolean]>('about').then(info => {
      [version,build,enabled] = info
    }).catch(() => { status = 'Could not read the app version.' })
    return () => {
      generation++
      if (enabled) void invoke('cancel_update').catch(() => {})
    }
  })

  function cancel() {
    generation++
    busy = false
    offer = undefined
    verified = false
    status = 'Update cancelled.'
    void invoke('cancel_update').catch(() => { status = 'Could not cancel. Reopen Settings.' })
  }

  async function run(download: boolean) {
    const request = ++generation
    busy = true
    status = download ? 'Downloading…' : 'Checking…'
    try {
      if (download) {
        const progress = new Channel<[number,number|null]>()
        progress.onmessage = ([bytes,total]) => {
          if (generation !== request || !busy) return
          status = total ? `Downloading · ${Math.floor(bytes * 100 / total)}%` : `Downloading · ${Math.ceil(bytes/1024)} KB`
        }
        await invoke('download_update',{progress})
        if (generation !== request) return
        verified = true
        status = 'Download verified.'
      } else {
        const result = await invoke<[string,string]|null>('check_update')
        if (generation !== request) return
        offer = result ?? undefined
        status = offer ? 'Update available.' : 'You’re up to date.'
      }
    } catch (error) {
      if (generation !== request) return
      offer = undefined
      status = typeof error === 'string' ? error : 'Update failed. Check again or download manually.'
    } finally {
      if (generation === request) busy = false
    }
  }

  async function decide(save: boolean) {
    confirm?.close()
    if (save && !(await apply())) return
    discard = !save
    confirm?.showModal()
  }

  async function install() {
    confirm?.close()
    status = 'Installing…'
    lock(true)
    try {
      await invoke('install_update')
    } catch (error) {
      status = typeof error === 'string' ? error : 'Installation failed. Download manually.'
      verified = false
      offer = undefined
      lock(false)
    }
  }
</script>

<header>
  <img src={icon} width="56" height="56" alt=""/>
  <div>
    <h2>Welkin</h2>
    {#if version}<small>{version} · Build {build} · {enabled ? 'Local rehearsal' : 'Private beta'}</small>{/if}
  </div>
</header>
{#if enabled}
  {#if offer}
    <strong>Welkin {offer[0]}</strong>
    <p class="notes">{offer[1]}</p>
  {/if}
  {#if busy}
    <button type="button" onclick={cancel}>Cancel update</button>
  {:else if verified}
    <button type="button" disabled={blocked} onclick={() => { discard = false; confirm?.showModal() }}>Review installation</button>
    <button type="button" onclick={cancel}>Cancel update</button>
  {:else}
    <button type="button" onclick={() => run(!!offer)}>{offer ? 'Download update' : 'Check for Updates'}</button>
  {/if}
{:else if version}
  <p>In-app updates are off for this beta. To update, quit Welkin and replace it with the new copy from the disk image.</p>
{/if}
<p role="status">{status}</p>
<button type="button" onclick={() => invoke('open_releases').catch(() => { status = 'Visit github.com/RJTPP/welkin/releases in your browser.' })}>Open releases in browser ↗</button>

<dialog bind:this={confirm} aria-label="Confirm update">
  {#if dirty && !discard}
    <h2>Unsaved changes</h2>
    <button type="button" onclick={() => confirm?.close()}>Keep editing</button>
    <button type="button" onclick={() => decide(true)}>Apply and continue</button>
    <button type="button" onclick={() => decide(false)}>Discard and continue</button>
  {:else}
    <h2>Install Welkin {offer?.[0]}?</h2>
    <p>{discard ? 'Unapplied edits will be discarded. ' : ''}Welkin will restart after installation.</p>
    <button type="button" onclick={() => confirm?.close()}>Keep editing</button>
    <button type="button" disabled={blocked} onclick={install}>Install and restart</button>
  {/if}
</dialog>

<style>
  header { display: flex; align-items: center; gap: 10px; margin: 0 0 12px -4px }
  small { color: var(--secondary); font-size: 12px }
  dialog { color: var(--text); background: var(--surface); border: 1px solid var(--border); border-radius: 12px; max-width: 78vw }
  h2 { margin: 0; font: 23px/1.2 Georgia, serif }
  p { color: var(--secondary); margin: 8px 0 16px; overflow-wrap: anywhere }
  p:empty { margin: 0 }
  .notes { white-space: pre-line }
  button { font: inherit; padding: 6px 10px; margin: 6px 0; background: var(--control); color: var(--text); border: 1px solid var(--border); border-radius: 7px; cursor: pointer }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
</style>
