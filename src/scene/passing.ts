// Use visible motion time. The cloud loop wraps sooner than the longest
// quiet interval and the wall clock may jump during sleep.
const durations = { birds: 14, steam: 11, traffic: 10, meteor: 1.65 }
export type EventKind = keyof typeof durations
export type Passage = { kind: EventKind; progress: number }
type Light = { elevation: number; morning: number }

export function eligible(kind: EventKind, { elevation }: Light) {
  switch (kind) {
    case 'birds': return elevation > 0
    case 'steam': return true
    case 'traffic': return elevation >= -12 && elevation < 7
    case 'meteor': return elevation < -12
  }
}

function choose(light: Light, random: number) {
  const options = (Object.keys(durations) as EventKind[]).filter(kind => eligible(kind, light))
  // Give the mug an extra chance during the morning.
  if (light.morning > .5 && light.elevation > 0) options.push('steam')
  return options[Math.min(options.length - 1, Math.floor(random * options.length))]
}

export class PassingDetails {
  private remaining = 0
  private active?: Passage
  private enabled = false

  constructor(private random = Math.random) {}

  private wait() {
    this.active = undefined
    this.remaining = 480 + 720 * this.random()
  }

  disable() {
    this.enabled = false
    this.active = undefined
  }

  interrupt() {
    if (this.active) this.wait()
  }

  advance(seconds: number, enabled: boolean, light: Light): Passage | undefined {
    if (!enabled) {
      this.disable()
      return
    }
    if (!this.enabled) {
      this.enabled = true
      this.wait()
      return
    }
    if (this.active) {
      const { kind } = this.active
      const progress = this.active.progress + seconds / durations[kind]
      if (progress >= 1 || !eligible(kind, light)) this.wait()
      else this.active = { kind, progress }
    } else {
      this.remaining -= seconds
      if (this.remaining <= 0) {
        this.active = { kind: choose(light, this.random()), progress: 0 }
      }
    }
    return this.active
  }
}
