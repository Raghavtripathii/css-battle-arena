import { describe, it, expect, afterEach, vi } from 'vitest'
import { buildShareText, shareResult } from './share'

afterEach(() => { vi.unstubAllGlobals() })

describe('buildShareText', () => {
  it('names the level, title and score', () => {
    const text = buildShareText({ levelId: 12, title: 'Dead Center', score: 91 })
    expect(text).toContain('91%')
    expect(text).toContain('Level 12')
    expect(text).toContain('Dead Center')
    expect(text).toContain('CSS Battle Arena')
    expect(text).not.toContain('pixel-perfect')
  })

  it('celebrates a perfect score', () => {
    expect(buildShareText({ levelId: 1, title: 'X', score: 100 })).toContain('pixel-perfect')
  })

  it('says Daily Challenge for the daily level', () => {
    const text = buildShareText({ levelId: 17, title: 'Cards', score: 96, daily: true })
    expect(text).toContain('Daily Challenge')
    expect(text).not.toContain('Level 17')
  })
})

describe('shareResult', () => {
  it('copies text and link to the clipboard on desktop', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const outcome = await shareResult('hello', 'https://example.com')
    expect(outcome).toBe('copied')
    expect(writeText).toHaveBeenCalledWith('hello\nhttps://example.com')
  })

  it('reports failure when the clipboard is blocked', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    expect(await shareResult('hello', 'https://example.com')).toBe('failed')
  })

  it('reports failure when there is no clipboard at all', async () => {
    vi.stubGlobal('navigator', {})
    expect(await shareResult('hello', 'https://example.com')).toBe('failed')
  })

  it('uses the native share sheet on touch devices', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    vi.stubGlobal('navigator', { share, clipboard: { writeText: vi.fn() } })
    expect(await shareResult('hello', 'https://example.com')).toBe('shared')
    expect(share).toHaveBeenCalledWith({ text: 'hello', url: 'https://example.com' })
  })

  it('treats closing the share sheet as cancelled, not as an error', async () => {
    const writeText = vi.fn()
    const abort = new DOMException('closed', 'AbortError')
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(abort), clipboard: { writeText } })
    expect(await shareResult('hello', 'https://example.com')).toBe('cancelled')
    expect(writeText).not.toHaveBeenCalled()
  })

  it('falls back to copying if the native share fails for another reason', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new Error('boom')), clipboard: { writeText } })
    expect(await shareResult('hello', 'https://example.com')).toBe('copied')
  })
})
