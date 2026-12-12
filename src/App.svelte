<script lang="ts">
  import { onMount } from 'svelte'
  import { isTauri } from '@tauri-apps/api/core'
  import { attachWindow } from './renderer/window'
  import Preview from './Preview.svelte'

  const lab = import.meta.env.DEV && !isTauri()
  let canvas: HTMLCanvasElement
  let failure = $state('')
  let scene = $state.raw<ReturnType<typeof attachWindow>>()
  onMount(() => {
    scene = attachWindow(canvas, message => { failure = message })
    return () => scene?.dispose()
  })
</script>

<main class:lab>
  <section aria-label="Welkin">
    <canvas bind:this={canvas} class:failed={!!failure} aria-label="Test skyline and daylight"></canvas>
    {#if failure}<p role="status">{failure}</p>{/if}
  </section>
  {#if lab && scene}<Preview change={scene.preview} />{/if}
</main>

<style>
  main {
    display: grid;
    height: 100dvh;
    color: #f1ece3;
    font: 14px system-ui, sans-serif;
    background: #10141e;
  }
  main.lab {
    box-sizing: border-box;
    height: auto;
    min-height: 100dvh;
    padding: 24px 0;
    justify-content: center;
    align-content: center;
    grid-template-columns: min(92vw, 108vh, 960px);
    gap: 20px;
  }
  section {
    position: relative;
    overflow: hidden;
    background: linear-gradient(#56598a, #ef8261 54%, #ffc486 68%, #363257 68%, #181e35);
  }
  .lab section { aspect-ratio: 3 / 2; border-radius: 9px }
  canvas { position: absolute; width: 100%; height: 100% }
  .failed { visibility: hidden }
  p { position: absolute; inset: auto 12px 0; font-size: 12px }
</style>
