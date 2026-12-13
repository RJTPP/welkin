export const seasons = ['spring', 'summer', 'autumn', 'winter'] as const
export type Painting = typeof seasons[number] | 'original'
export type SeasonChoice = Painting | 'automatic'
export type Hemisphere = 'automatic' | 'north' | 'south'
export type CivilDate = { year: number; month: number; day: number }

// Only cache explicit zones. Device-local dates must follow a zone change
// even when it happens within the same second.
let cached: { zone: string; formatter: Intl.DateTimeFormat } | undefined

export function civilDate(at: Date, zone: string): CivilDate {
  if (!zone) return { year: at.getFullYear(), month: at.getMonth() + 1, day: at.getDate() }
  if (cached?.zone !== zone) {
    cached = { zone, formatter: new Intl.DateTimeFormat('en-US', {
      timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric',
    }) }
  }
  const parts = cached.formatter.formatToParts(at)
  const value = (name: string) => Number(parts.find(p => p.type === name)?.value)
  return { year: value('year'), month: value('month'), day: value('day') }
}

export function effectiveHemisphere(override: Hemisphere, latitude: number | null) {
  if (override !== 'automatic') return override
  return latitude != null && latitude < 0 ? 'south' : 'north'
}

export function paintingFor(date: CivilDate, choice: SeasonChoice, hemisphere: Hemisphere,
  latitude: number | null): Painting {
  if (choice !== 'automatic') return choice
  // March starts the first quarter. December through February wrap together.
  const offset = effectiveHemisphere(hemisphere, latitude) === 'south' ? 6 : 0
  return seasons[Math.floor(((date.month + 9 + offset) % 12) / 3)]
}
