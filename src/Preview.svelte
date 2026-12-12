<script lang="ts">
  let { change }: { change: (date?: Date) => void } = $props()
  let date = $state('2026-03-21')
  let minute = $state(1050)
  let live = $state(false)
  const digits = (n: number) => String(n).padStart(2, '0')
  const time = $derived(digits(Math.floor(minute / 60)) + ':' + digits(minute % 60))
  $effect(() => {
    const value = new Date(date + 'T' + time)
    if (live || Number.isFinite(value.getTime())) change(live ? undefined : value)
  })
</script>

<div class="controls">
  <strong>Welkin <small>Test scene</small></strong>
  <input type="date" aria-label="Preview date" bind:value={date} disabled={live} />
  <input type="range" aria-label="Time of day" aria-valuetext={time}
    min="0" max="1439" bind:value={minute} disabled={live} />
  <output>{live ? 'Local' : time}</output>
  <button onclick={() => live = !live}>{live ? 'Scrub' : 'Use clock'}</button>
</div>

<style>
  .controls { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; color-scheme: dark }
  strong { font: 22px Georgia, serif; margin-right: auto }
  small { margin-left: 5px; color: #bac0cd; font: 12px system-ui }
  input, button { font: inherit }
  button, input[type=date] {
    background: #202735;
    color: inherit;
    border: 1px solid #444c5d;
    border-radius: 6px;
    padding: 7px 10px;
  }
  input[type=range] { flex: 1 1 150px; accent-color: #f9bf90 }
  output { font-variant-numeric: tabular-nums }
  button { cursor: pointer }
  button:hover { background: #343d4e }
</style>
