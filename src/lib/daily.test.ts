import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  dateKey, getDailyLevelId, isDailyDone, getDailyStreak, recordDailyCompletion, resetDaily,
} from './daily'

function installFakeStorage() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem:    (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem:    (k: string, v: string) => { store.set(k, String(v)) },
    removeItem: (k: string) => { store.delete(k) },
  })
  return store
}

const levelsOf = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }))
const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h, 0, 0)

describe('dateKey', () => {
  it('formats the local date as YYYY-MM-DD with zero padding', () => {
    expect(dateKey(day(2026, 3, 7))).toBe('2026-03-07')
    expect(dateKey(day(2026, 12, 31))).toBe('2026-12-31')
  })
})

describe('getDailyLevelId', () => {
  const levels = levelsOf(46)

  it('is deterministic for a given day, whatever the time of day', () => {
    expect(getDailyLevelId(levels, day(2026, 6, 10, 0))).toBe(getDailyLevelId(levels, day(2026, 6, 10, 23)))
  })

  it('always returns an id that exists', () => {
    const ids = new Set(levels.map(l => l.id))
    for (let i = 0; i < 400; i++) {
      expect(ids.has(getDailyLevelId(levels, day(2026, 1, 1 + i)))).toBe(true)
    }
  })

  it('never repeats the same level two days in a row', () => {
    for (let i = 0; i < 400; i++) {
      const a = getDailyLevelId(levels, day(2026, 1, 1 + i))
      const b = getDailyLevelId(levels, day(2026, 1, 2 + i))
      expect(a).not.toBe(b)
    }
  })

  it('visits every level once before any repeats', () => {
    const seen = new Set<number>()
    for (let i = 0; i < levels.length; i++) seen.add(getDailyLevelId(levels, day(2026, 1, 1 + i)))
    expect(seen.size).toBe(levels.length)
  })

  it('still cycles through everything when the level count is a multiple of 7', () => {
    const l = levelsOf(49)
    const seen = new Set<number>()
    for (let i = 0; i < l.length; i++) seen.add(getDailyLevelId(l, day(2026, 1, 1 + i)))
    expect(seen.size).toBe(49)
  })

  it('works with a single level and rejects an empty list', () => {
    expect(getDailyLevelId(levelsOf(1), day(2026, 6, 10))).toBe(1)
    expect(() => getDailyLevelId([], day(2026, 6, 10))).toThrow()
  })
})

describe('daily streak', () => {
  const levels = levelsOf(46)
  const idFor = (d: Date) => getDailyLevelId(levels, d)

  beforeEach(() => { installFakeStorage() })
  afterEach(() => { vi.unstubAllGlobals() })

  it('starts empty', () => {
    const now = day(2026, 6, 10)
    expect(isDailyDone(now)).toBe(false)
    expect(getDailyStreak(now)).toBe(0)
  })

  it('counts the first completion as a 1-day streak', () => {
    const now = day(2026, 6, 10)
    expect(recordDailyCompletion(idFor(now), levels, now)).toBe(true)
    expect(isDailyDone(now)).toBe(true)
    expect(getDailyStreak(now)).toBe(1)
  })

  it('only counts once per day', () => {
    const now = day(2026, 6, 10)
    recordDailyCompletion(idFor(now), levels, now)
    expect(recordDailyCompletion(idFor(now), levels, day(2026, 6, 10, 20))).toBe(false)
    expect(getDailyStreak(now)).toBe(1)
  })

  it('ignores any level that is not todays daily level', () => {
    const now = day(2026, 6, 10)
    const other = levels.find(l => l.id !== idFor(now))!.id
    expect(recordDailyCompletion(other, levels, now)).toBe(false)
    expect(isDailyDone(now)).toBe(false)
  })

  it('grows across consecutive days', () => {
    for (let d = 10; d <= 12; d++) {
      const now = day(2026, 6, d)
      recordDailyCompletion(idFor(now), levels, now)
    }
    expect(getDailyStreak(day(2026, 6, 12))).toBe(3)
  })

  it('works across a month boundary', () => {
    recordDailyCompletion(idFor(day(2026, 1, 31)), levels, day(2026, 1, 31))
    recordDailyCompletion(idFor(day(2026, 2, 1)), levels, day(2026, 2, 1))
    expect(getDailyStreak(day(2026, 2, 1))).toBe(2)
  })

  it('restarts at 1 after a missed day', () => {
    recordDailyCompletion(idFor(day(2026, 6, 10)), levels, day(2026, 6, 10))
    recordDailyCompletion(idFor(day(2026, 6, 11)), levels, day(2026, 6, 11))
    recordDailyCompletion(idFor(day(2026, 6, 14)), levels, day(2026, 6, 14))
    expect(getDailyStreak(day(2026, 6, 14))).toBe(1)
  })

  it('keeps showing yesterdays streak until the day is over, then drops to 0', () => {
    recordDailyCompletion(idFor(day(2026, 6, 10)), levels, day(2026, 6, 10))
    expect(getDailyStreak(day(2026, 6, 11))).toBe(1)
    expect(isDailyDone(day(2026, 6, 11))).toBe(false)
    expect(getDailyStreak(day(2026, 6, 12))).toBe(0)
  })

  it('resetDaily clears everything', () => {
    const now = day(2026, 6, 10)
    recordDailyCompletion(idFor(now), levels, now)
    resetDaily()
    expect(isDailyDone(now)).toBe(false)
    expect(getDailyStreak(now)).toBe(0)
  })
})
