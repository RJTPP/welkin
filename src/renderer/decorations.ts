import type { Holiday } from '../scene/holidays'

type Brush = CanvasRenderingContext2D
type Paint = string | CanvasGradient
type Detail = { x: number; y: number; width: number; height: number; paint: (c: Brush) => void }

function oval(c: Brush, color: Paint, x: number, y: number, rx: number, ry: number) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}

function shape(c: Brush, color: Paint, path: string) {
  c.fillStyle = color
  c.fill(new Path2D(path))
}

function glow(c: Brush, x: number, y: number, radius: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, color)
  light.addColorStop(1, color.slice(0, 7) + '00')
  oval(c, light, x, y, radius, radius)
}

function tree(c: Brush) {
  c.translate(586, 910)
  // A broken reflection in the grain of the wood.
  for (let i = 0; i < 12; i++) {
    oval(c, '#ffae4938', 6 * Math.cos(i * 2), 10 + i * 3, 25 - i * 1.6, 1.5)
  }
  oval(c, '#27132375', 7, 6, 36, 6)
  oval(c, '#180e1ed0', 0, 5, 23, 5)
  shape(c, '#613622', 'M-17 -4H17V5Q0 11 -17 5Z')
  oval(c, '#bb7941', 0, -4, 17, 4)
  c.fillStyle = '#482321'
  c.fillRect(-4, -21, 8, 18)
  // Irregular, repeatable tiers of needles. No frame-to-frame shimmer.
  for (let tier = 0; tier < 10; tier++) {
    const y = -93 + tier * 9
    const width = 6 + tier * 3.1
    for (let i = 0; i < 23; i++) {
      const x = (i / 11 - 1) * width
      const tip = y + 2 * Math.cos(4 * i + tier) + 3 * Math.sin(i + tier * 9)
      const colors = ['#122728', '#183931', '#295039', '#40623b', '#697344']
      const shade = Math.min(4, Math.floor(1.4 + Math.sin(i * 5 + tier) + i / 11))
      shape(c, colors[shade], `M${x * .48 - 4} ${y - 13} L${x} ${tip} l6 -5 L${x * .45 + 2} ${y - 15}Z`)
    }
  }
  glow(c, 0, -108, 24, '#ffac4670')
  shape(c, '#ffe294', 'M0 -118L3 -111L10 -111L4 -106L6 -99L0 -103L-6 -99L-4 -106L-10 -111L-3 -111Z')
  for (const [x, y] of [[-4,-84],[9,-69],[-13,-54],[4,-44],[-20,-30],[21,-26],[-4,-20]]) {
    glow(c, x, y, 15, '#ffa52bc0')
    oval(c, '#ffe997', x, y, 2.6, 2.6)
    oval(c, '#fff8dc', x, y, 1.5, 1.5)
  }
}

function lantern(c: Brush) {
  // Keep the cap below the hover controls even at 240 × 160.
  c.translate(1393, 266)
  c.fillStyle = '#50232a'
  c.fillRect(-1, -255, 2, 221)
  glow(c, 0, 0, 78, '#ff7d2770')
  shape(c, '#99272a', 'M-1 33H1V50L6 82L-6 80L-1 50Z')
  oval(c, '#ffb844', 0, 49, 3, 4)
  const paper = c.createRadialGradient(0, 3, 2, 0, 0, 36)
  paper.addColorStop(0, '#ffe590')
  paper.addColorStop(.55, '#ff7135')
  paper.addColorStop(1, '#a71921')
  oval(c, paper, 0, 0, 34, 33)
  c.strokeStyle = '#93242792'
  for (const w of [12, 23, 30, 34]) {
    c.beginPath()
    c.ellipse(0, 0, w, 33, 0, 0, Math.PI * 2)
    c.stroke()
  }
  for (const y of [-34, 33]) {
    c.fillStyle = '#6e2526'
    c.fillRect(-13, y - 4, 26, 8)
    c.fillStyle = '#f6aa44'
    c.fillRect(-13, y - 1, 26, 2)
  }
}

function envelope(c: Brush) {
  c.translate(592, 894)
  c.rotate(-.14)
  shape(c, '#3613219c', 'M-57 -12H44L62 19H-41Z')
  shape(c, '#aa1f23', 'M-60 -16H44L60 15H-44Z')
  shape(c, '#d03829', 'M-60 -16H44L-1 4Z')
  c.strokeStyle = '#f19643'
  c.lineWidth = 1.5
  c.stroke(new Path2D('M-55 -14H41L55 12H-42Z'))
  c.scale(1, .54)
  for (let i = 0; i < 5; i++) {
    c.rotate(Math.PI * .4)
    oval(c, '#edb655', 0, 8, 4.4, 7)
  }
  oval(c, '#ffe69f', 0, 0, 3, 3)
}

// Transparent cutouts in the same top-left coordinate system as the paintings.
export const decorations: Record<Holiday, Detail[]> = {
  christmas: [{ x: 516, y: 764, width: 144, height: 208, paint: tree }],
  lunarNewYear: [
    { x: 1312, y: 0, width: 160, height: 360, paint: lantern },
    { x: 516, y: 854, width: 160, height: 80, paint: envelope },
  ],
}
