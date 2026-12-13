// Time here is unwrapped, visible motion time. The cloud loop wraps sooner
// than the longest quiet interval and the wall clock may jump during sleep.
export type Passage = { kind: 'birds'; progress: number }
export type Light = { elevation: number }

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
      const progress = this.active.progress + seconds / 14
      if (progress >= 1 || light.elevation <= 0) this.wait()
      else this.active = { kind: 'birds', progress }
    } else {
      this.remaining -= seconds
      if (this.remaining <= 0) {
        if (light.elevation > 0) this.active = { kind: 'birds', progress: 0 }
        else this.wait()
      }
    }
    return this.active
  }
}
