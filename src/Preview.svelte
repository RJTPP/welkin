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
  <strong>Welkin</strong>
  <input type="date" aria-label="Preview date" bind:value={date} disabled={live} />
  <label class="timeline">
    <span>Local time</span>
    <input type="range" aria-label="Time of day" aria-valuetext={time}
      min="0" max="1439" bind:value={minute} disabled={live} />
    <output>{live ? 'Live' : time}</output>
  </label>
  <button onclick={() => live = !live}>{live ? 'Scrub' : 'Use clock'}</button>
</div>

<style>
  .controls { display: flex; align-items: center; flex-wrap: wrap; gap: 16px; color-scheme: light }
  strong { font: 30px Georgia, serif; letter-spacing: -.04em; margin-right: auto }
  button, input { font: inherit }
  button, input[type=date] {
    border: 1px solid #bda482;
    border-radius: 8px;
    background: #fff8e9;
    color: inherit;
    padding: 8px 11px;
  }
  .timeline { display: flex; align-items: center; gap: 12px; flex: 1 1 240px; font-size: 13px }
  input[type=range] { flex: 1; min-width: 0; width: 100%; accent-color: #914624; margin: 0; cursor: pointer }
  output { text-align: center; font-variant-numeric: tabular-nums; min-width: 5ch }
  button { min-width: 92px; background: #6c341b; color: #fff7ef; cursor: pointer; border-color: #6c341b }
  button:hover { background: #8e4623 }
  :focus-visible { outline: 2px solid #6c341b; outline-offset: 3px }
  @media (max-width: 760px) {
    .timeline { order: 3; flex-basis: 100% }
    .controls { gap: 10px }
  }
  @media (max-width: 400px) {
    strong { font-size: 21px }
    input[type=date], button { padding: 6px 7px; font-size: 12px; min-width: 0 }
  }
</style>
