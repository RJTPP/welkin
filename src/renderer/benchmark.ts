import { invoke } from '@tauri-apps/api/core'

// Enabled only for the matching desktop benchmark build. CPU submission
// durations do not include the asynchronous work the GPU does afterwards.
export function startMeasurement(canvas: HTMLCanvasElement, bytes: number) {
  let start = performance.now()
  let count = 0
  let total = 0
  function report(event: string) {
    const now = performance.now()
    const data = {
      event, elapsedMs: Math.round(now - start), draws: count,
      meanSubmitMs: count ? +(total / count).toFixed(3) : null,
      width: canvas.width, height: canvas.height, bytes,
    }
    void invoke('report_benchmark', { report: JSON.stringify(data) })
    start = now
    count = total = 0
  }
  report('ready')
  return {
    record(ms: number) { count++; total += ms },
    report,
  }
}
