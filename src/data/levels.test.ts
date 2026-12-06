import { describe, it, expect } from 'vitest'
import { LEVELS } from './allLevels'
import { EXPERT_LEVELS } from './expertLevels'

describe('LEVELS data', () => {
  it('has unique, consecutive ids starting at 1', () => {
    LEVELS.forEach((l, i) => expect(l.id).toBe(i + 1))
  })

  it('has valid difficulty values', () => {
    for (const l of LEVELS) expect(['easy', 'medium', 'hard', 'expert']).toContain(l.difficulty)
  })

  it('has non-empty text fields', () => {
    for (const l of LEVELS) {
      expect(l.title.trim(), `level ${l.id} title`).not.toBe('')
      expect(l.description.trim(), `level ${l.id} description`).not.toBe('')
      expect(l.html.trim(), `level ${l.id} html`).not.toBe('')
      expect(l.targetCSS.trim(), `level ${l.id} targetCSS`).not.toBe('')
    }
  })

  it('has exactly 3 non-empty hints per level', () => {
    for (const l of LEVELS) {
      expect(l.hints, `level ${l.id} hints`).toHaveLength(3)
      l.hints.forEach(h => expect(h.trim()).not.toBe(''))
    }
  })

  it('has sane pointsToWin and timeLimit', () => {
    for (const l of LEVELS) {
      expect(l.pointsToWin, `level ${l.id} pointsToWin`).toBeGreaterThanOrEqual(50)
      expect(l.pointsToWin, `level ${l.id} pointsToWin`).toBeLessThanOrEqual(100)
      expect(l.timeLimit, `level ${l.id} timeLimit`).toBeGreaterThanOrEqual(30)
      expect(l.timeLimit, `level ${l.id} timeLimit`).toBeLessThanOrEqual(600)
    }
  })

  it('has unique titles', () => {
    const titles = LEVELS.map(l => l.title)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('puts every expert level after the core levels, and demands 90%+ to pass', () => {
    expect(EXPERT_LEVELS.length).toBeGreaterThan(0)
    for (const l of EXPERT_LEVELS) {
      expect(l.difficulty, `level ${l.id} difficulty`).toBe('expert')
      expect(l.pointsToWin, `level ${l.id} pointsToWin`).toBeGreaterThanOrEqual(90)
    }
    expect(EXPERT_LEVELS[0].id).toBe(LEVELS.length - EXPERT_LEVELS.length + 1)
  })

  it('marks only expert levels as the hardest tier', () => {
    const expertIds = new Set(EXPERT_LEVELS.map(l => l.id))
    for (const l of LEVELS) expect(l.difficulty === 'expert').toBe(expertIds.has(l.id))
  })
})
