import { describe, expect, it } from 'vitest'
import {
  HOLIDAY_IDS,
  HOLIDAY_META,
  chineseLunarDate,
  easterSunday,
  goodFriday,
  holidayForDate,
  holidaysForDate,
  nthWeekdayOfMonth,
  qingmingDay,
  resolveActiveHoliday,
} from './holiday-dates.js'

describe('HOLIDAY_META / HOLIDAY_IDS', () => {
  it('defines all 18 holidays with unique ids', () => {
    expect(HOLIDAY_META).toHaveLength(18)
    expect(new Set(HOLIDAY_IDS).size).toBe(18)
  })
})

describe('easterSunday / goodFriday / nthWeekdayOfMonth / qingmingDay', () => {
  it('computes Good Friday accurately across 2025-2030', () => {
    expect(easterSunday(2025)).toEqual({ year: 2025, month: 4, day: 20 })
    expect(goodFriday(2025)).toEqual({ year: 2025, month: 4, day: 18 })
    expect(goodFriday(2026)).toEqual({ year: 2026, month: 4, day: 3 })
    expect(goodFriday(2027)).toEqual({ year: 2027, month: 3, day: 26 })
    expect(goodFriday(2028)).toEqual({ year: 2028, month: 4, day: 14 })
    expect(goodFriday(2029)).toEqual({ year: 2029, month: 3, day: 30 })
    expect(goodFriday(2030)).toEqual({ year: 2030, month: 4, day: 19 })
  })

  it('computes Mother’s Day, Father’s Day, and Thanksgiving', () => {
    // 2026: May 10 (Sun), June 21 (Sun), Nov 26 (Thu)
    expect(nthWeekdayOfMonth(2026, 5, 0, 2)).toBe(10)
    expect(nthWeekdayOfMonth(2026, 6, 0, 3)).toBe(21)
    expect(nthWeekdayOfMonth(2026, 11, 4, 4)).toBe(26)
  })

  it('computes Qingming day in April', () => {
    expect(qingmingDay(2025)).toBe(4)
    expect(qingmingDay(2026)).toBe(5)
    expect(qingmingDay(2027)).toBe(5)
    expect(qingmingDay(2028)).toBe(4)
  })
})

describe('holidaysForDate / holidayForDate', () => {
  it('matches all 18 holidays on their real 2026 dates', () => {
    const cases2026 = [
      [{ year: 2026, month: 1, day: 1 }, 'new-years-day'],
      [{ year: 2026, month: 2, day: 17 }, 'spring-festival'],
      [{ year: 2026, month: 2, day: 14 }, 'valentines-day'],
      [{ year: 2026, month: 4, day: 3 }, 'good-friday'],
      [{ year: 2026, month: 4, day: 1 }, 'april-fools'],
      [{ year: 2026, month: 4, day: 5 }, 'qingming'],
      [{ year: 2026, month: 5, day: 1 }, 'labor-day'],
      [{ year: 2026, month: 5, day: 10 }, 'mothers-day'],
      [{ year: 2026, month: 6, day: 19 }, 'dragon-boat'],
      [{ year: 2026, month: 6, day: 21 }, 'fathers-day'],
      [{ year: 2026, month: 9, day: 25 }, 'mid-autumn'],
      [{ year: 2026, month: 10, day: 19 }, 'double-ninth-next'],
      [{ year: 2026, month: 11, day: 1 }, 'all-saints'],
      [{ year: 2026, month: 11, day: 26 }, 'thanksgiving'],
      [{ year: 2026, month: 11, day: 27 }, 'black-friday'],
      [{ year: 2026, month: 12, day: 25 }, 'christmas'],
      [{ year: 2026, month: 12, day: 26 }, 'boxing-day'],
      [{ year: 2026, month: 12, day: 31 }, 'new-years-eve'],
    ]

    const matched = []
    for (const [date, expected] of cases2026) {
      expect(holidayForDate(date)).toBe(expected)
      matched.push(expected)
    }
    expect(new Set(matched).size).toBe(18)
  })

  it('matches lunar holidays across 2025-2030', () => {
    expect(holidayForDate({ year: 2025, month: 1, day: 29 })).toBe('spring-festival')
    expect(holidayForDate({ year: 2025, month: 5, day: 31 })).toBe('dragon-boat')
    expect(holidayForDate({ year: 2025, month: 10, day: 6 })).toBe('mid-autumn')
    expect(holidayForDate({ year: 2025, month: 10, day: 30 })).toBe('double-ninth-next')
    expect(holidayForDate({ year: 2027, month: 2, day: 7 })).toBe('spring-festival')
    expect(holidayForDate({ year: 2028, month: 10, day: 27 })).toBe('double-ninth-next')
    expect(holidayForDate({ year: 2030, month: 6, day: 5 })).toBe('dragon-boat')
  })

  it('returns null on an ordinary non-holiday date', () => {
    expect(holidaysForDate({ year: 2026, month: 11, day: 30 })).toEqual([])
    expect(holidayForDate({ year: 2026, month: 11, day: 30 })).toBeNull()
  })

  it('never matches a leap lunar month as a non-leap holiday', () => {
    // 2025-07-25 is 閏六月初一 (6bis/1)
    const leap = chineseLunarDate(2025, 7, 25)
    expect(leap?.isLeap).toBe(true)
    expect(holidayForDate({ year: 2025, month: 7, day: 25 })).toBeNull()
  })

  it('supports Date objects using local calendar parts', () => {
    expect(holidayForDate(new Date(2026, 11, 25, 14, 0, 0))).toBe('christmas')
  })
})

describe('resolveActiveHoliday', () => {
  it('returns override when a valid holiday id is supplied', () => {
    expect(
      resolveActiveHoliday({ override: 'mid-autumn', date: { year: 2026, month: 11, day: 30 } }),
    ).toBe('mid-autumn')
  })

  it('returns null when override is "none" even on Christmas', () => {
    expect(
      resolveActiveHoliday({ override: 'none', date: { year: 2026, month: 12, day: 25 } }),
    ).toBeNull()
  })

  it('falls back to the date rule when override is null', () => {
    expect(
      resolveActiveHoliday({ override: null, date: { year: 2026, month: 12, day: 25 } }),
    ).toBe('christmas')
    expect(
      resolveActiveHoliday({ override: null, date: { year: 2026, month: 11, day: 30 } }),
    ).toBeNull()
  })
})
