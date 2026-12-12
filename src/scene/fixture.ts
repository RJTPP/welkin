import type { Frame, Layer } from '../renderer/compositor'

// Synthetic workload only. Keep the seasonal clock deterministic for comparisons.
export function fixtureFrame(date: Date, seconds: number): Frame {
  const fraction = (date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600) / 24
  const season = (date.getMonth() + (date.getDate() - 1) / 31 - 5.7) * Math.PI / 6
  const duration = (12 + 3 * Math.cos(season)) / 24
  const progress = 0.5 + (fraction - 0.5) / duration
  const altitude = Math.sin(Math.PI * Math.max(-0.5, Math.min(1.5, progress)))
  return {
    day: Math.max(0, Math.min(1, 0.4 + 2.5 * altitude)),
    warmth: Math.exp(-((altitude - 0.045) ** 2) * 38),
    sunX: 0.22 + progress * 0.56,
    sunY: 0.65 - 0.47 * altitude,
    seconds,
  }
}

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Cannot allocate a texture surface')
  return context
}

// The test data exercises tiling, alpha, small bright features and masked tinting.
// Create only at upload time, never in the render loop.
export function fixtureLayers(): Layer[] {
  let seed = 819
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const layers: Layer[] = []
  for (let n = 0; n < 3; n++) {
    const ctx = surface(1536, 384)
    for (let i = 0; i < 19; i++) {
      const x = random() * 1536
      const y = 80 + random() * 224
      ctx.fillStyle = 'rgba(255,248,244,0.18)'
      for (const tile of [-1536, 0, 1536]) {
        ctx.beginPath()
        ctx.ellipse(x + tile, y, 40 + i * 6, 4 + i, -0.08, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    layers.push({ source: ctx.canvas, rect: [0, n * 0.125, 1, 0.375], drift: 0.002 + n * 0.001 })
  }

  for (const [i, color] of ['#98acc7', '#667b9b', '#405379', '#223351'].entries()) {
    const ctx = surface(1536, 512)
    const mask = surface(1536, 512)
    ctx.fillStyle = color
    mask.fillStyle = '#fff'
    for (let x = 0; x < 1536;) {
      const w = 18 + Math.floor(random() * 80)
      const y = 20 + i * 72 + Math.floor(random() * 162)
      ctx.fillRect(x, y, w, 512 - y)
      for (let a = x + 6; a < x + w - 6; a += 10) {
        for (let b = y + 10; b < 512; b += 14) {
          if (random() < 0.22) mask.fillRect(a, b, 4, 6)
        }
      }
      x += w
    }
    layers.push({ source: ctx.canvas, mask: mask.canvas, rect: [0, 0.5, 1, 0.5] })
  }
  return layers
}
