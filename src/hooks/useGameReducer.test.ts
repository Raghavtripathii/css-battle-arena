import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { gameReducer, initialState } from './useGameReducer'
import { LEVELS } from '../data/allLevels'
import { getDailyLevelId, getDailyStreak, isDailyDone } from '../lib/daily'
import type { GameState } from '../types'

// vitest runs in node, which has no localStorage — give the storage helpers a fake one
function installFakeStorage() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem:    (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem:    (k: string, v: string) => { store.set(k, String(v)) },
    removeItem: (k: string) => { store.delete(k) },
    clear:      () => store.clear(),
  })
  return store
}

const level1 = LEVELS[0]

function playing(overrides: Partial<GameState> = {}): GameState {
  return { ...gameReducer(initialState, { type: 'START_LEVEL', levelId: level1.id }), ...overrides }
}

describe('gameReducer', () => {
  let store: Map<string, string>

  beforeEach(() => { store = installFakeStorage() })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it('starts on the home screen with nothing running', () => {
    expect(initialState.screen).toBe('home')
    expect(initialState.currentLevelId).toBeNull()
    expect(initialState.isTimerRunning).toBe(false)
  })

  it('GO_LEVEL_SELECT shows the level list and clears the current level', () => {
    const next = gameReducer(playing(), { type: 'GO_LEVEL_SELECT' })
    expect(next.screen).toBe('levelSelect')
    expect(next.currentLevelId).toBeNull()
  })

  it('GO_HOME resets everything', () => {
    const next = gameReducer(playing({ score: 55, userCSS: 'x' }), { type: 'GO_HOME' })
    expect(next).toEqual(initialState)
  })

  describe('START_LEVEL', () => {
    it('opens the level with a full timer and a running clock', () => {
      const next = gameReducer(initialState, { type: 'START_LEVEL', levelId: level1.id })
      expect(next.screen).toBe('playing')
      expect(next.currentLevelId).toBe(level1.id)
      expect(next.timeLeft).toBe(level1.timeLimit)
      expect(next.score).toBe(0)
      expect(next.isTimerRunning).toBe(true)
      expect(next.userCSS).toBe('')
    })

    it('restores CSS the player saved earlier', () => {
      store.set(`level_code_${level1.id}`, '.box { color: red; }')
      const next = gameReducer(initialState, { type: 'START_LEVEL', levelId: level1.id })
      expect(next.userCSS).toBe('.box { color: red; }')
    })

    it('ignores a level id that does not exist', () => {
      const next = gameReducer(initialState, { type: 'START_LEVEL', levelId: 99999 })
      expect(next).toBe(initialState)
    })

    it('can open the expert levels too', () => {
      const last = LEVELS[LEVELS.length - 1]
      const next = gameReducer(initialState, { type: 'START_LEVEL', levelId: last.id })
      expect(next.screen).toBe('playing')
      expect(next.timeLeft).toBe(last.timeLimit)
    })
  })

  describe('UPDATE_CSS / UPDATE_SCORE', () => {
    it('stores the CSS in state and autosaves it per level', () => {
      const next = gameReducer(playing(), { type: 'UPDATE_CSS', css: '.a{}' })
      expect(next.userCSS).toBe('.a{}')
      expect(store.get(`level_code_${level1.id}`)).toBe('.a{}')
    })

    it('does not write anything to storage when no level is open', () => {
      const next = gameReducer(initialState, { type: 'UPDATE_CSS', css: '.a{}' })
      expect(next.userCSS).toBe('.a{}')
      expect(store.size).toBe(0)
    })

    it('updates the live score', () => {
      expect(gameReducer(playing(), { type: 'UPDATE_SCORE', score: 42 }).score).toBe(42)
    })
  })

  describe('SUBMIT_RESULT', () => {
    it('passes at exactly the threshold: completes the level and saves progress', () => {
      const next = gameReducer(playing(), { type: 'SUBMIT_RESULT', score: level1.pointsToWin })
      expect(next.screen).toBe('complete')
      expect(next.isTimerRunning).toBe(false)
      expect(next.score).toBe(level1.pointsToWin)
      expect(store.get(`completed_${level1.id}`)).toBe('true')
      expect(store.get(`personal_best_${level1.id}`)).toBe(String(level1.pointsToWin))
    })

    it('fails one point below the threshold and saves no progress', () => {
      const next = gameReducer(playing(), { type: 'SUBMIT_RESULT', score: level1.pointsToWin - 1 })
      expect(next.screen).toBe('failed')
      expect(next.isTimerRunning).toBe(false)
      expect(store.has(`completed_${level1.id}`)).toBe(false)
      expect(store.has(`personal_best_${level1.id}`)).toBe(false)
    })

    it('keeps the higher personal best', () => {
      store.set(`personal_best_${level1.id}`, '98')
      gameReducer(playing(), { type: 'SUBMIT_RESULT', score: 90 })
      expect(store.get(`personal_best_${level1.id}`)).toBe('98')

      gameReducer(playing(), { type: 'SUBMIT_RESULT', score: 100 })
      expect(store.get(`personal_best_${level1.id}`)).toBe('100')
    })

    it('records the score even when the current level is unknown', () => {
      const next = gameReducer(initialState, { type: 'SUBMIT_RESULT', score: 77 })
      expect(next.score).toBe(77)
      expect(next.screen).toBe('home')
    })
  })

  describe('TICK', () => {
    it('counts the timer down by one second', () => {
      const next = gameReducer(playing({ timeLeft: 30 }), { type: 'TICK' })
      expect(next.timeLeft).toBe(29)
      expect(next.screen).toBe('playing')
    })

    it('fails the level when the last second runs out', () => {
      const next = gameReducer(playing({ timeLeft: 1 }), { type: 'TICK' })
      expect(next.timeLeft).toBe(0)
      expect(next.screen).toBe('failed')
      expect(next.isTimerRunning).toBe(false)
    })

    it('does nothing when the timer is stopped', () => {
      const state = playing({ timeLeft: 30, isTimerRunning: false })
      expect(gameReducer(state, { type: 'TICK' })).toBe(state)
    })
  })

  describe('RETRY_LEVEL', () => {
    it('resets timer and score but keeps the saved CSS', () => {
      store.set(`level_code_${level1.id}`, '.keep { me: 1; }')
      const failed = playing({ screen: 'failed', score: 40, timeLeft: 0, isTimerRunning: false })
      const next = gameReducer(failed, { type: 'RETRY_LEVEL' })
      expect(next.screen).toBe('playing')
      expect(next.score).toBe(0)
      expect(next.timeLeft).toBe(level1.timeLimit)
      expect(next.isTimerRunning).toBe(true)
      expect(next.userCSS).toBe('.keep { me: 1; }')
    })

    it('does nothing when there is no current level', () => {
      expect(gameReducer(initialState, { type: 'RETRY_LEVEL' })).toBe(initialState)
    })
  })

  describe('daily challenge streak', () => {
    it('counts when the passed level is todays daily level', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 5, 10, 12, 0, 0))
      const dailyId = getDailyLevelId(LEVELS)
      const daily = LEVELS.find(l => l.id === dailyId)!

      const started = gameReducer(initialState, { type: 'START_LEVEL', levelId: dailyId })
      gameReducer(started, { type: 'SUBMIT_RESULT', score: daily.pointsToWin })

      expect(isDailyDone()).toBe(true)
      expect(getDailyStreak()).toBe(1)
    })

    it('ignores a pass on any other level', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 5, 10, 12, 0, 0))
      const dailyId = getDailyLevelId(LEVELS)
      const other = LEVELS.find(l => l.id !== dailyId)!

      const started = gameReducer(initialState, { type: 'START_LEVEL', levelId: other.id })
      gameReducer(started, { type: 'SUBMIT_RESULT', score: 100 })

      expect(isDailyDone()).toBe(false)
      expect(getDailyStreak()).toBe(0)
    })

    it('does not count a failed attempt at the daily level', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 5, 10, 12, 0, 0))
      const dailyId = getDailyLevelId(LEVELS)

      const started = gameReducer(initialState, { type: 'START_LEVEL', levelId: dailyId })
      gameReducer(started, { type: 'SUBMIT_RESULT', score: 1 })

      expect(isDailyDone()).toBe(false)
    })
  })
})
