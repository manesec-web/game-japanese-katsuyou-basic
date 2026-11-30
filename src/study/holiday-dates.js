// Pure holiday calendar rules for the Home screen's abstract whiteboard.
// Supports fixed Gregorian dates, weekday-of-month holidays, Easter / Good
// Friday (Gregorian computus), solar term 清明節, and Chinese lunar holidays
// via `Intl.DateTimeFormat('en-u-ca-chinese', ...)`.

export const HOLIDAY_META = [
  { id: 'new-years-day', name: '元旦', en: "New Year's Day" },
  { id: 'spring-festival', name: '春節', en: 'Spring Festival' },
  { id: 'valentines-day', name: '情人節', en: "Valentine's Day" },
  { id: 'good-friday', name: '耶穌受難日', en: 'Good Friday' },
  { id: 'april-fools', name: '愚人節', en: "April Fools' Day" },
  { id: 'qingming', name: '清明節', en: 'Qingming Festival' },
  { id: 'labor-day', name: '勞動節', en: 'Labor Day' },
  { id: 'mothers-day', name: '母親節', en: "Mother's Day" },
  { id: 'dragon-boat', name: '端午節', en: 'Dragon Boat Festival' },
  { id: 'fathers-day', name: '父親節', en: "Father's Day" },
  { id: 'mid-autumn', name: '中秋節', en: 'Mid-Autumn Festival' },
  { id: 'double-ninth-next', name: '重陽節翌日', en: 'Day After Double Ninth' },
  { id: 'all-saints', name: '諸聖節', en: "All Saints' Day" },
  { id: 'thanksgiving', name: '感恩節', en: 'Thanksgiving' },
  { id: 'black-friday', name: '黑色星期五', en: 'Black Friday' },
  { id: 'christmas', name: '聖誕節', en: 'Christmas Day' },
  { id: 'boxing-day', name: '聖誕節翌日', en: 'Boxing Day' },
  { id: 'new-years-eve', name: '新年前夜', en: "New Year's Eve" },
]

export const HOLIDAY_IDS = HOLIDAY_META.map((item) => item.id)

const LEAP_MONTH_RE = /bis|閏|闰|L/i

let chineseCalendarFormatter = null

function getChineseFormatter() {
  if (chineseCalendarFormatter) return chineseCalendarFormatter
  if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') return null
  try {
    chineseCalendarFormatter = new Intl.DateTimeFormat('en-u-ca-chinese', {
      timeZone: 'Asia/Shanghai',
      month: 'numeric',
      day: 'numeric',
    })
  } catch {
    chineseCalendarFormatter = null
  }
  return chineseCalendarFormatter
}

/**
 * Anonymous Gregorian Computus for Western Easter Sunday.
 * Returns `{ year, month, day }` (month 1-12).
 */
export function easterSunday(year) {
  if (!Number.isInteger(year) || year < 1583) return null
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return { year, month, day }
}

/**
 * Good Friday (Easter Sunday minus 2 days).
 */
export function goodFriday(year) {
  const easter = easterSunday(year)
  if (!easter) return null
  const dt = new Date(Date.UTC(easter.year, easter.month - 1, easter.day - 2))
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  }
}

/**
 * Nth occurrence (1-based) of `weekday` (0=Sun..6=Sat) in `year`/`month` (1-12).
 */
export function nthWeekdayOfMonth(year, month, weekday, nth) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(weekday) || !Number.isInteger(nth)) {
    return null
  }
  if (month < 1 || month > 12 || weekday < 0 || weekday > 6 || nth < 1) return null
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const offset = (weekday - firstWeekday + 7) % 7
  const day = 1 + offset + (nth - 1) * 7
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCMonth() + 1 !== month) return null
  return day
}

/**
 * Solar term 清明節 day in April (1900–2099).
 */
export function qingmingDay(year) {
  if (!Number.isInteger(year) || year < 1900 || year > 2099) return null
  const yy = year % 100
  const c = year >= 2000 ? 4.81 : 5.59
  return Math.floor(yy * 0.2422 + c) - Math.floor(yy / 4)
}

/**
 * Chinese lunar month/day for a Gregorian date `{ year, month, day }` in Asia/Shanghai.
 * Returns `{ month, day, isLeap }` or `null` when unavailable.
 */
export function chineseLunarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  const fmt = getChineseFormatter()
  if (!fmt) return null
  try {
    const dt = new Date(Date.UTC(year, month - 1, day, 4, 0, 0))
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() + 1 !== month ||
      dt.getUTCDate() !== day
    ) {
      return null
    }
    const parts = fmt.formatToParts(dt)
    const monthPart = parts.find((p) => p.type === 'month')?.value ?? ''
    const dayPart = parts.find((p) => p.type === 'day')?.value ?? ''
    const isLeap = LEAP_MONTH_RE.test(monthPart)
    const lunarMonth = Number.parseInt(monthPart.replace(/\D+/g, ''), 10)
    const lunarDay = Number.parseInt(dayPart.replace(/\D+/g, ''), 10)
    if (!Number.isInteger(lunarMonth) || !Number.isInteger(lunarDay)) return null
    return { month: lunarMonth, day: lunarDay, isLeap }
  } catch {
    return null
  }
}

function normalizeDateInput(input) {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null
    return {
      year: input.getFullYear(),
      month: input.getMonth() + 1,
      day: input.getDate(),
    }
  }
  if (input && typeof input === 'object') {
    const { year, month, day } = input
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
    const check = new Date(Date.UTC(year, month - 1, day))
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) {
      return null
    }
    return { year, month, day }
  }
  return null
}

/**
 * Returns an ordered array of matching holiday IDs for a given date.
 */
export function holidaysForDate(date = new Date()) {
  const d = normalizeDateInput(date)
  if (!d) return []
  const { year, month, day } = d
  const matches = []

  if (month === 1 && day === 1) matches.push('new-years-day')
  if (month === 2 && day === 14) matches.push('valentines-day')

  const gf = goodFriday(year)
  if (gf && gf.month === month && gf.day === day) matches.push('good-friday')

  if (month === 4 && day === 1) matches.push('april-fools')
  if (month === 4 && day === qingmingDay(year)) matches.push('qingming')
  if (month === 5 && day === 1) matches.push('labor-day')
  if (month === 5 && day === nthWeekdayOfMonth(year, 5, 0, 2)) matches.push('mothers-day')
  if (month === 6 && day === nthWeekdayOfMonth(year, 6, 0, 3)) matches.push('fathers-day')
  if (month === 11 && day === 1) matches.push('all-saints')

  const tgDay = nthWeekdayOfMonth(year, 11, 4, 4)
  if (month === 11 && day === tgDay) matches.push('thanksgiving')
  if (month === 11 && tgDay !== null && day === tgDay + 1) matches.push('black-friday')

  if (month === 12 && day === 25) matches.push('christmas')
  if (month === 12 && day === 26) matches.push('boxing-day')
  if (month === 12 && day === 31) matches.push('new-years-eve')

  const lunar = chineseLunarDate(year, month, day)
  if (lunar && !lunar.isLeap) {
    if (lunar.month === 1 && lunar.day === 1) matches.push('spring-festival')
    if (lunar.month === 5 && lunar.day === 5) matches.push('dragon-boat')
    if (lunar.month === 8 && lunar.day === 15) matches.push('mid-autumn')
    if (lunar.month === 9 && lunar.day === 10) matches.push('double-ninth-next')
  }

  return matches
}

/**
 * Returns the primary matching holiday ID for a date, or null when none matches.
 */
export function holidayForDate(date = new Date()) {
  const list = holidaysForDate(date)
  return list.length > 0 ? list[0] : null
}

/**
 * Resolves the active holiday ID given an optional test `override` (`null`, `'none'`, or a holiday ID)
 * and a calendar `date`.
 */
export function resolveActiveHoliday({ override = null, date = new Date() } = {}) {
  if (HOLIDAY_IDS.includes(override)) return override
  if (override === 'none') return null
  return holidayForDate(date)
}
