<script lang="ts">
  import { onMount } from 'svelte'
  import { LOOP_SECONDS } from './scene/motion'

  let { change, motionSeconds, animate }: {
    animate: boolean
    change: (date?: Date, seconds?: number) => void
    motionSeconds: () => number
  } = $props()
  let date = $state('2026-03-21')
  let minute = $state(1050)
  let live = $state(false)
  let phase = $state(0)
  let playing = $state(false)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = $state(motion.matches)

  // Sample the renderer only on freeze. It owns the single animation clock.
  function freeze() {
    // Match the slider step so re-entering the displayed value reproduces the frame.
    phase = Number(motionSeconds().toFixed(1))
    playing = false
  }

  const reason = $derived(reduced ? 'Reduce Motion is on' : !animate ? 'Enable Animate the scene in Appearance to play' : undefined)
  $effect(() => {
    if (reason && playing) freeze()
  })

  function toggleMotion() {
    if (playing) freeze()
    else playing = true
  }

  onMount(() => {
    function onMotionChange() {
      reduced = motion.matches
    }
    motion.addEventListener('change', onMotionChange)
    return () => motion.removeEventListener('change', onMotionChange)
  })

  const digits = (n: number) => String(n).padStart(2, '0')
  const time = $derived(digits(Math.floor(minute / 60)) + ':' + digits(minute % 60))
  const phaseText = $derived(phase.toFixed(1) + ' s')
  const selectedDate = $derived(new Date(date + 'T' + time))
  let lastDate: Date
  $effect(() => {
    // A date field can be empty while editing. Keep the motion control usable.
    if (Number.isFinite(selectedDate.getTime())) lastDate = selectedDate
    change(live ? undefined : lastDate, playing ? undefined : phase)
  })
</script>

<div class="controls">
  <div class="board">
    <div class="date">
      <strong>Welkin</strong>
      <input type="date" aria-label="Preview date" bind:value={date} disabled={live} />
    </div>
    <div class="timelines">
      <label for="time">Local time</label>
      <input id="time" type="range" aria-label="Time of day" aria-valuetext={time}
        min="0" max="1439" bind:value={minute} disabled={live} />
      <output for="time">{live ? 'Live' : time}</output>
      <button onclick={() => live = !live}>{live ? 'Scrub' : 'Use clock'}</button>

      <label for="phase">Motion</label>
      <input id="phase" type="range" aria-label="Motion phase" aria-valuetext={phaseText}
        min="0" max={LOOP_SECONDS} step="0.1" bind:value={phase} disabled={playing} />
      <output for="phase">{playing ? 'Playing' : phaseText}</output>
      <button disabled={!!reason} title={reason}
        onclick={toggleMotion}>
        {playing ? 'Freeze' : 'Play'}
      </button>
    </div>
  </div>
</div>

<style>
  .controls { container-type: inline-size; color-scheme: light }
  .board { display: flex; align-items: center; gap: 26px }
  .date { display: grid; gap: 6px }
  strong { font: 28px Georgia, serif; letter-spacing: -.04em }
  .timelines {
    display: grid;
    flex: 1;
    grid-template-columns: auto minmax(0, 1fr) 7ch 90px;
    align-items: center;
    gap: 10px 14px;
    font-size: 13px;
  }
  button, input { font: inherit; min-width: 0 }
  button, input[type=date] {
    border: 1px solid #bda482;
    border-radius: 8px;
    background: #fff8e9;
    color: inherit;
    padding: 7px 10px;
  }
  input[type=range] { width: 100%; accent-color: #914624; margin: 0; cursor: pointer }
  output { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap }
  button { background: #6c341b; color: #fff7ef; cursor: pointer; border-color: #6c341b }
  button:enabled:hover { background: #8e4623 }
  :disabled { cursor: default; opacity: .65 }
  :focus-visible { outline: 2px solid #6c341b; outline-offset: 3px }
  @media (prefers-color-scheme: dark) {
    .controls { color-scheme: dark }
    button, input[type=date] { background: #2d313d; color: #faf2e4; border-color: #676976 }
    input[type=range] { accent-color: #f5bc86 }
    button:enabled:hover { background: #484955 }
    :focus-visible { outline-color: #f5bc86 }
  }
  @container (max-width: 560px) {
    .board { display: grid; gap: 14px }
    .date { display: flex; justify-content: space-between; align-items: center }
    .timelines { gap: 8px; grid-template-columns: auto minmax(0, 1fr) 7ch 76px; font-size: 12px }
    button { padding-inline: 3px }
  }
  @container (max-width: 320px) {
    strong { font-size: 21px }
    input[type=date] { padding: 6px; font-size: 12px }
    .timelines { grid-template-columns: auto minmax(0, 1fr) 7ch 64px; gap: 6px }
  }
</style>
