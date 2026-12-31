import { describe, expect, it } from 'vitest'
import {
  addDays,
  isValidDateKey,
  isValidTime,
  parseDateKey,
  timeToMinutes,
  toDateKey,
} from '../src/lib/dates.ts'

describe('date keys (local time)', () => {
  it('formats a local date without UTC conversion', () => {
    // 23:30 local on 24 Dec must stay 24 Dec regardless of time zone.
    expect(toDateKey(new Date(2026, 11, 24, 23, 30))).toBe('2026-12-24')
    expect(toDateKey(new Date(2026, 11, 25, 0, 0))).toBe('2026-12-25')
  })

  it('rejects impossible and out-of-range dates', () => {
    for (const bad of ['2026-02-30', '2026-13-01', '2026-00-10', '2027-02-29', '1999-12-31', '2101-01-01', '2026-1-5', 'abc', '']) {
      expect(isValidDateKey(bad), bad).toBe(false)
    }
  })

  it('accepts real dates including leap days', () => {
    expect(isValidDateKey('2028-02-29')).toBe(true)
    expect(parseDateKey('2026-12-24')?.getDate()).toBe(24)
  })

  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08') // US DST start
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30') // EU DST start
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01') // US DST end
  })

  it('validates HH:mm times', () => {
    expect(isValidTime('00:00')).toBe(true)
    expect(isValidTime('23:59')).toBe(true)
    for (const bad of ['24:00', '9:30', '12:60', '12:5', '1230', '']) {
      expect(isValidTime(bad), bad).toBe(false)
    }
    expect(timeToMinutes('09:30')).toBe(570)
  })
})
