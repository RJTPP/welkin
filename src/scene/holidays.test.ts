import { expect, test } from 'vitest'
import { civilDate } from './calendar'
import { holidaysFor, selectedHolidays } from './holidays'

const both = { christmas: true, lunarNewYear: true }
const dates = ['02-17','02-06','01-26','02-13','02-03','01-23','02-11','01-31','02-19','02-08','01-28']

test.each(dates.map((day, i) => [2026 + i, day] as const))('seven days around %i-%s', (year, day) => {
  for (let offset = -4; offset <= 4; offset++) {
    const instant = new Date(`${year}-${day}T00:00:00Z`)
    instant.setUTCDate(instant.getUTCDate() + offset)
    const expected = Math.abs(offset) <= 3 ? ['lunarNewYear'] : []
    expect(holidaysFor(civilDate(instant, 'UTC'), both)).toEqual(expected)
    instant.setUTCHours(23, 59, 59)
    expect(holidaysFor(civilDate(instant, 'UTC'), both)).toEqual(expected)
  }
})

test('Christmas uses local midnight, even outside Lunar New Year coverage', () => {
  const at = (day: string, zone = 'Asia/Bangkok') =>
    holidaysFor(civilDate(new Date('2037-12-' + day + 'Z'), zone), both)
  expect(at('19T16:59')).toEqual([])
  expect(at('19T17:00')).toEqual(['christmas'])
  expect(at('19T17:00', 'America/Los_Angeles')).toEqual([])
  expect(at('26T16:59')).toEqual(['christmas'])
  expect(at('26T17:00')).toEqual([])
  for (const year of [2025, 2037]) {
    for (const month of [1, 2]) for (let day = 1; day <= 31; day++) {
      expect(holidaysFor({ year, month, day }, both)).toEqual([])
    }
  }
})

test('even if dates overlap, only enabled layers appear and their order is stable', () => {
  expect(selectedHolidays(both, both)).toEqual(['christmas', 'lunarNewYear'])
  expect(selectedHolidays({ ...both, christmas: false }, both)).toEqual(['lunarNewYear'])
  expect(selectedHolidays({ ...both, lunarNewYear: false }, both)).toEqual(['christmas'])
  expect(selectedHolidays({ christmas: false, lunarNewYear: false }, both)).toEqual([])
})
