import { useRef, useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGameReducer } from './hooks/useGameReducer'
import { useScoreAnimation } from './hooks/useScoreAnimation'
import GameScreen from './components/GameScreen'
import SolutionPanel from './components/SolutionPanel'
import ProgressStats from './components/ProgressStats'
import ErrorBoundary from './components/ErrorBoundary'
import Button from './components/Button'
import { BUTTON_BASE, BUTTON_VARIANTS, PRIMARY_STYLE, SECONDARY_STYLE } from './components/buttonStyles'
import { LEVELS } from './data/allLevels'
import { isLevelCompleted, getPersonalBest, clearAllProgress } from './lib/storage'
import { getDailyLevelId, isDailyDone, getDailyStreak, resetDaily } from './lib/daily'
import { useIsMobile } from './hooks/useViewport'
import type { GameAction } from './types'

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.3 } },
  exit:    { opacity: 0, transition: { duration: 0.2 } },
}

// Exact literal values copied from redesign-mockup.html's <style> block — not
// re-derived, not estimated from a screenshot. Every color/size below is a
// 1:1 copy of that file's .diff-tag / .card rules.
const DIFFICULTY_COLORS: Record<string, string> = {
  easy:   '#34d399',
  medium: '#fbbf24',
  hard:   '#f87171',
  expert: '#c084fc',
}

export default function App() {
  const [state, dispatch] = useGameReducer()
  const isMobile = useIsMobile()
  const currentLevel = LEVELS.find(l => l.id === state.currentLevelId)
  const animatedFailScore = useScoreAnimation(state.score, 700)
  // bumped after a progress reset so the stats and grid re-read storage
  const [progressVersion, setProgressVersion] = useState(0)

  const handleResetProgress = () => {
    const ok = window.confirm('Reset all progress? This clears completed levels, personal bests and saved code.')
    if (!ok) return
    clearAllProgress(LEVELS.map(l => l.id))
    resetDaily()
    setProgressVersion(v => v + 1)
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#0a0a0f] text-white">
        <AnimatePresence mode="wait">

          {state.screen === 'home' && (
            <motion.div key="home" {...fade}
              className="relative min-h-screen flex flex-col items-center justify-center text-center overflow-hidden"
              style={{ paddingTop: 100, paddingBottom: 100, paddingLeft: 24, paddingRight: 24 }}
            >
              {/* radial glow — exact mockup params: 700x500, top:-20%, centered, rgba(124,106,247,0.20) */}
              <div className="absolute pointer-events-none"
                style={{
                  top: '-20%', left: '50%', transform: 'translateX(-50%)',
                  width: 700, height: 500,
                  background: 'radial-gradient(ellipse, rgba(124,106,247,0.20) 0%, transparent 70%)',
                }}
              />

              <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.1, duration: 0.5 }}
                className="relative z-10" style={{ fontSize: 64 }}>
                ⚔️
              </motion.div>

              <div aria-hidden="true" style={{ height: 28 }} />

              <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="relative z-10 font-extrabold"
                style={{ fontSize: 56, letterSpacing: '-0.02em' }}
              >
                <span style={{ color: '#f0f0f8' }}>CSS Battle </span>
                <span style={{ background: 'linear-gradient(135deg, #f0f0f8 20%, #a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  Arena
                </span>
              </motion.h1>

              <div aria-hidden="true" style={{ height: 18 }} />

              <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="relative z-10"
                style={{ color: '#8a8a9c', fontSize: 17, maxWidth: 460, lineHeight: 1.6 }}>
                Match target designs by writing CSS.
                Scored by pixel-perfect comparison not guesswork.
              </motion.p>

              <div aria-hidden="true" style={{ height: 40 }} />

              <motion.button initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}
                transition={{ delay: 0.4 }}
                onClick={() => dispatch({ type: 'GO_LEVEL_SELECT' })}
                className={`${BUTTON_BASE} ${BUTTON_VARIANTS.primary} relative z-10`}
                style={PRIMARY_STYLE}>
                Start Playing
                <span aria-hidden="true">→</span>
              </motion.button>

              <ContinueButton dispatch={dispatch} />

              <div aria-hidden="true" style={{ height: 48 }} />

              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="relative z-10" style={{ display: 'flex', gap: 32 }}>
                <div className="text-center">
                  <div className="font-extrabold" style={{ fontSize: 22, color: '#d8d4fb' }}>{LEVELS.length}</div>
                  <div className="uppercase" style={{ fontSize: 11, color: '#5c5c70', letterSpacing: '0.08em', marginTop: 2 }}>Levels</div>
                </div>
                <div className="text-center">
                  <div className="font-extrabold" style={{ fontSize: 22, color: '#d8d4fb' }}>4</div>
                  <div className="uppercase" style={{ fontSize: 11, color: '#5c5c70', letterSpacing: '0.08em', marginTop: 2 }}>Difficulties</div>
                </div>
                <div className="text-center">
                  <div className="font-extrabold" style={{ fontSize: 22, color: '#d8d4fb' }}>100%</div>
                  <div className="uppercase" style={{ fontSize: 11, color: '#5c5c70', letterSpacing: '0.08em', marginTop: 2 }}>Precision scoring</div>
                </div>
              </motion.div>
            </motion.div>
          )}

          {state.screen === 'levelSelect' && (
            <motion.div key="levelSelect" {...fade}
              style={{ minHeight: '100vh', padding: isMobile ? '16px 0' : '40px 0', borderBottom: '4px dashed #1c1c2a', boxSizing: 'border-box' }}
            >
              <div style={{ maxWidth: 1040, margin: '0 auto', padding: isMobile ? '24px 16px' : '48px 40px', boxSizing: 'border-box' }}>

                <div style={isMobile
                  ? { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, marginBottom: 20 }
                  : { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28 }}>
                  <div>
                    <h2 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4, color: '#f0f0f8' }}>Choose a Level</h2>
                    <p style={{ color: '#6a6a7e', fontSize: 13 }}>{LEVELS.length} challenges · easy to expert</p>
                  </div>
                  <div style={{ display: 'flex', gap: 4, ...(isMobile ? { marginLeft: -14 } : {}) }}>
                    <button onClick={handleResetProgress}
                      style={{
                        color: '#6a6a7e', fontSize: 13, padding: '8px 14px', borderRadius: 8,
                        background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.color = '#f87171' }}
                      onMouseLeave={e => { e.currentTarget.style.color = '#6a6a7e' }}
                    >
                      Reset progress
                    </button>
                    <button onClick={() => dispatch({ type: 'GO_HOME' })}
                      style={{
                        color: '#6a6a7e', fontSize: 13, padding: '8px 14px', borderRadius: 8,
                        background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.color = '#a0a0b4' }}
                      onMouseLeave={e => { e.currentTarget.style.color = '#6a6a7e' }}
                    >
                      ← Home
                    </button>
                  </div>
                </div>

                <ProgressStats key={`stats-${progressVersion}`} />

                <DailyCard key={`daily-${progressVersion}`} dispatch={dispatch} />

                <LevelGrid key={`grid-${progressVersion}`} dispatch={dispatch} />
              </div>
            </motion.div>
          )}

          {state.screen === 'playing' && state.currentLevelId !== null && (
            <motion.div key={`playing-${state.currentLevelId}`} {...fade} className="h-screen">
              <GameScreen state={state} dispatch={dispatch} />
            </motion.div>
          )}

          {state.screen === 'complete' && currentLevel && (
            <motion.div key="complete" {...fade}>
              <SolutionPanel
                levelId={currentLevel.id}
                isDaily={currentLevel.id === getDailyLevelId(LEVELS)}
                dailyStreak={currentLevel.id === getDailyLevelId(LEVELS) && isDailyDone() ? getDailyStreak() : 0}
                targetCSS={currentLevel.targetCSS}
                userCSS={state.userCSS}
                score={state.score}
                levelTitle={currentLevel.title}
                hasNextLevel={LEVELS.some(l => l.id === currentLevel.id + 1)}
                onNext={() => {
                  const next = LEVELS.find(l => l.id === currentLevel.id + 1)
                  if (next) {
                    dispatch({ type: 'START_LEVEL', levelId: next.id })
                  } else {
                    // last level — nothing to advance to, send them back to browse
                    dispatch({ type: 'GO_LEVEL_SELECT' })
                  }
                }}
                onRetry={() => dispatch({ type: 'RETRY_LEVEL' })}
              />
            </motion.div>
          )}

          {state.screen === 'failed' && (
            <motion.div key="failed" {...fade} className="min-h-screen flex items-center justify-center px-6 py-14">
              <div className="text-center max-w-md w-full">
                <div className="text-6xl mb-6">{state.timeLeft <= 0 ? '⏰' : '📉'}</div>
                <h2 className="text-3xl font-extrabold tracking-tight mb-3">
                  {state.timeLeft <= 0 ? "Time's Up" : 'Not Quite There'}
                </h2>
                <p className="text-gray-400 mb-3">You reached</p>
                <div className="text-6xl font-black text-rose-400 tabular-nums">{animatedFailScore}%</div>
                <div className={`flex flex-wrap justify-center my-12 ${isMobile ? 'gap-4' : 'gap-36'}`}>
                  <Button variant="primary" onClick={() => dispatch({ type: 'RETRY_LEVEL' })}>
                    Try Again
                  </Button>
                  <Button variant="secondary" onClick={() => dispatch({ type: 'GO_LEVEL_SELECT' })}>
                    Level Select
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </ErrorBoundary>
  )
}

// today's daily challenge: same level for everyone, streak for playing it every day
function DailyCard({ dispatch }: { dispatch: React.Dispatch<GameAction> }) {
  const isMobile = useIsMobile()
  const levelId = getDailyLevelId(LEVELS)
  const level   = LEVELS.find(l => l.id === levelId)
  if (!level) return null

  const done   = isDailyDone()
  const streak = getDailyStreak()
  const accent = DIFFICULTY_COLORS[level.difficulty]

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.4 }}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        flexWrap: isMobile ? 'wrap' : 'nowrap',
        marginBottom: isMobile ? 20 : 28, padding: isMobile ? '14px 14px' : '16px 20px', borderRadius: 14,
        background: 'linear-gradient(135deg, rgba(124,106,247,0.14), rgba(244,114,182,0.08))',
        border: '1px solid #2a2450',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a78bfa', marginBottom: 4 }}>
          Daily challenge
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#f0f0f8', marginBottom: 3 }}>
          Level {level.id} · {level.title}
        </div>
        <div style={{ fontSize: 12, color: '#6a6a7e' }}>
          <span style={{ color: accent, fontWeight: 700, textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.05em' }}>
            {level.difficulty}
          </span>
          {' · '}
          {done ? 'Done for today ✓' : 'New one every day'}
          {streak > 0 && <span style={{ color: '#fbbf24', fontWeight: 600 }}> · 🔥 {streak} day streak</span>}
        </div>
      </div>
      <button
        onClick={() => dispatch({ type: 'START_LEVEL', levelId: level.id })}
        style={{
          flexShrink: 0, padding: '10px 20px', borderRadius: 999, fontSize: 13, fontWeight: 600,
          fontFamily: 'inherit', cursor: 'pointer', color: done ? '#c4b8ff' : '#ffffff',
          border: done ? '1px solid rgba(124,106,247,0.4)' : 'none',
          background: done ? 'transparent' : 'linear-gradient(135deg, #7c6af7, #6355d6)',
          boxShadow: done ? 'none' : '0 4px 18px rgba(124,106,247,0.3)',
          ...(isMobile ? { width: '100%' } : {}),
        }}
      >
        {done ? 'Play again' : "Play today's challenge →"}
      </button>
    </motion.div>
  )
}

function ContinueButton({ dispatch }: { dispatch: React.Dispatch<GameAction> }) {
  const hasProgress = LEVELS.some(l => isLevelCompleted(l.id))
  const next = LEVELS.find(l => !isLevelCompleted(l.id))
  // nothing to continue: brand-new player, or every level is already done
  if (!hasProgress || !next) return null

  return (
    <>
      <div aria-hidden="true" style={{ height: 14 }} />
      <motion.button initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}
        transition={{ delay: 0.45 }}
        onClick={() => dispatch({ type: 'START_LEVEL', levelId: next.id })}
        className={`${BUTTON_BASE} ${BUTTON_VARIANTS.secondary} relative z-10`}
        style={SECONDARY_STYLE}>
        Continue · Level {next.id}
        <span aria-hidden="true">→</span>
      </motion.button>
    </>
  )
}

type DifficultyFilter = 'all' | 'easy' | 'medium' | 'hard' | 'expert'

const DIFFICULTY_FILTERS: { value: DifficultyFilter; label: string }[] = [
  { value: 'all',    label: 'All' },
  { value: 'easy',   label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard',   label: 'Hard' },
  { value: 'expert', label: 'Expert' },
]

function LevelGrid({ dispatch }: { dispatch: React.Dispatch<GameAction> }) {
  const isMobile = useIsMobile()
  const [query, setQuery]         = useState('')
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all')
  const gridRef   = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  // press "/" anywhere on this screen to jump to the search box
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // arrow keys / Home / End move focus between level cards; Enter or Space opens one
  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
    const grid = gridRef.current
    if (!grid) return
    const cards = Array.from(grid.querySelectorAll<HTMLButtonElement>('[data-level-card]'))
    const current = cards.indexOf(document.activeElement as HTMLButtonElement)
    if (current === -1) return

    // how many cards sit on the first row = number of columns right now
    const firstTop = cards[0].offsetTop
    let cols = 0
    for (const card of cards) {
      if (card.offsetTop !== firstTop) break
      cols++
    }
    cols = Math.max(1, cols)

    let next = current
    if (e.key === 'ArrowRight') next = Math.min(cards.length - 1, current + 1)
    if (e.key === 'ArrowLeft')  next = Math.max(0, current - 1)
    if (e.key === 'ArrowDown')  next = Math.min(cards.length - 1, current + cols)
    if (e.key === 'ArrowUp')    next = Math.max(0, current - cols)
    if (e.key === 'Home')       next = 0
    if (e.key === 'End')        next = cards.length - 1

    e.preventDefault()
    cards[next].focus()
    cards[next].scrollIntoView({ block: 'nearest' })
  }

  const filtered = LEVELS.filter(level => {
    const matchesQuery = level.title.toLowerCase().includes(query.trim().toLowerCase())
    const matchesDifficulty = difficulty === 'all' || level.difficulty === difficulty
    return matchesQuery && matchesDifficulty
  })

  return (
    <div>
      {/* .toolbar / .search / .pills — literal copy of redesign-mockup.html */}
      <div style={isMobile
        ? { display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }
        : { display: 'flex', gap: 12, marginBottom: 28 }}>
        <div style={{ position: 'relative', flex: 1, ...(isMobile ? {} : { maxWidth: 280 }) }}>
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={isMobile ? 'Search levels…' : 'Search levels…  ( / )'}
            aria-label="Search levels by name. Press slash to focus."
            style={{
              width: '100%', boxSizing: 'border-box',
              background: '#12121c', border: '1px solid #1e1e2c', borderRadius: 10,
              padding: '10px 14px 10px 36px', fontSize: 13, color: '#f0f0f8',
              fontFamily: 'inherit', outline: 'none',
            }}
          />
          <span aria-hidden="true" style={{
            position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
            color: '#4a4a5c', fontSize: 13, pointerEvents: 'none',
          }}>
            ⌕
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6, ...(isMobile ? { overflowX: 'auto' } : {}) }} role="group" aria-label="Filter by difficulty">
          {DIFFICULTY_FILTERS.map(f => {
            const active = difficulty === f.value
            return (
              <button
                key={f.value}
                onClick={() => setDifficulty(f.value)}
                aria-pressed={active}
                style={{
                  padding: isMobile ? '10px 16px' : '9px 16px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                  fontFamily: 'inherit', cursor: 'pointer', flexShrink: 0,
                  background: active ? '#7c6af7' : '#12121c',
                  color: active ? '#ffffff' : '#6a6a7e',
                  border: `1px solid ${active ? '#7c6af7' : '#1e1e2c'}`,
                }}
              >
                {f.label}
              </button>
            )
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 0', color: '#6a6a7e', fontSize: 13 }}>
          No levels match "{query}"{difficulty !== 'all' ? ` in ${difficulty}` : ''}.
        </div>
      ) : (
        // .grid — literal copy: display:grid; grid-template-columns:repeat(4,1fr); gap:14px
        <div
          ref={gridRef}
          onKeyDown={handleGridKeyDown}
          style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: isMobile ? 10 : 14 }}
        >
          {filtered.map((level, i) => {
            const completed = isLevelCompleted(level.id)
            const best = getPersonalBest(level.id)
            const accent = DIFFICULTY_COLORS[level.difficulty]
            return (
              <motion.button key={level.id}
                data-level-card
                aria-label={`Level ${level.id}: ${level.title}, ${level.difficulty}${completed ? ', completed' : ''}`}
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                transition={{ delay: Math.min(i, 12) * 0.03 }}
                onClick={() => dispatch({ type: 'START_LEVEL', levelId: level.id })}
                style={{
                  position: 'relative', overflow: 'hidden', textAlign: 'left',
                  background: '#12121c', border: '1px solid #1e1e2c', borderRadius: 14,
                  padding: isMobile ? 14 : 18, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                {/* .card::before left accent bar */}
                <span aria-hidden="true" style={{
                  position: 'absolute', top: 0, left: 0, bottom: 0, width: 3, background: accent,
                }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 20, fontWeight: 800, color: '#2c2c3c' }}>
                    {String(level.id).padStart(2, '0')}
                  </span>
                  {level.isNew && !completed && (
                    <span style={{
                      fontSize: 9, background: 'rgba(124,106,247,0.18)', color: '#a78bfa',
                      padding: '3px 8px', borderRadius: 999, fontWeight: 700, letterSpacing: '0.05em',
                    }}>
                      NEW
                    </span>
                  )}
                  {completed && (
                    <span style={{
                      fontSize: 9, background: 'rgba(52,211,153,0.15)', color: '#34d399',
                      padding: '3px 8px', borderRadius: 999, fontWeight: 700,
                    }}>
                      ✓ Done
                    </span>
                  )}
                </div>

                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10, color: '#f0f0f8' }}>
                  {level.title}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 9, textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.05em', color: accent }}>
                    {level.difficulty}
                  </span>
                  {best > 0 && (
                    <span style={{ fontSize: 10, color: '#52526a', fontFamily: 'monospace' }}>
                      {best}%
                    </span>
                  )}
                </div>
              </motion.button>
            )
          })}
        </div>
      )}
    </div>
  )
}
