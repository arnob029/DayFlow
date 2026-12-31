// Local-time date helpers. Dates are stored as local calendar keys (YYYY-MM-DD)
// and never converted through UTC (no toISOString for dates).

export const MIN_YEAR = 2000
export const MAX_YEAR = 2100

const pad = (n: number): string => String(n).padStart(2, '0')

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Parses a YYYY-MM-DD key into a local Date at midnight; null if not a real date in range. */
export function parseDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < MIN_YEAR || year > MAX_YEAR) return null
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

export function isValidDateKey(key: string): boolean {
  return parseDateKey(key) !== null
}

export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export function timeToMinutes(value: string): number {
  const [h, m] = value.split(':')
  return Number(h) * 60 + Number(m)
}

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes()
}

/** Adds calendar days in local time (DST-safe because it uses setDate). */
export function addDays(key: string, days: number): string {
  const date = parseDateKey(key)
  if (!date) throw new Error('Invalid date key')
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

export function formatWeekday(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(date)
}

export function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date)
}

/** Short label for a date key relative to today: "Today", "Tomorrow", "Yesterday", or "Mon 28 Dec". */
export function formatRelativeDate(key: string, todayKey: string): string {
  if (key === todayKey) return 'Today'
  if (key === addDays(todayKey, 1)) return 'Tomorrow'
  if (key === addDays(todayKey, -1)) return 'Yesterday'
  const date = parseDateKey(key)
  if (!date) return key
  const today = parseDateKey(todayKey)
  const sameYear = today !== null && today.getFullYear() === date.getFullYear()
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
}

export function formatTime(value: string): string {
  const [h, m] = value.split(':')
  const date = new Date(2000, 0, 1, Number(h), Number(m))
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date)
}
