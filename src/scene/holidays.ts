import type { CivilDate } from './calendar'

export type Holiday = 'christmas' | 'lunarNewYear'
type Choices = Record<Holiday, boolean>

// First day of the first lunar month, Hong Kong Observatory calendars.
// https://www.hko.gov.hk/en/gts/time/conversion.htm
// January and February fit on a single day scale even in leap years.
const firstDays = new Map([
  [2026, 31 + 17], [2027, 31 + 6], [2028, 26], [2029, 31 + 13],
  [2030, 31 + 3], [2031, 23], [2032, 31 + 11], [2033, 31],
  [2034, 31 + 19], [2035, 31 + 8], [2036, 28],
])

export function selectedHolidays(enabled: Choices, active: Choices): Holiday[] {
  const order: Holiday[] = ['christmas', 'lunarNewYear']
  return order.filter(key => enabled[key] && active[key])
}

export function holidaysFor({ year, month, day }: CivilDate, enabled: Choices) {
  const first = firstDays.get(year)
  const ordinal = month === 1 ? day : 31 + day
  return selectedHolidays(enabled, {
    christmas: month === 12 && day >= 20 && day <= 26,
    lunarNewYear: month <= 2 && first !== undefined && Math.abs(ordinal - first) <= 3,
  })
}
