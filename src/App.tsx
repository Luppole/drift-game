import { useState, useEffect, useCallback, useRef } from 'react'

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
type Dir = 'up' | 'down' | 'left' | 'right'
type GridSize = 5 | 6 | 7

interface Stone {
  id: number
  color: string
  glow: string
  row: number
  col: number
  goalRow: number
  goalCol: number
  locked: boolean
}

interface Puzzle {
  n: GridSize
  stones: Stone[]
  par: number
  solution: Dir[]
  dateKey: string
}

// ─────────────────────────────────────────────────────────────
// PALETTE
// ─────────────────────────────────────────────────────────────
const PALETTE = [
  { color: '#ff4466', glow: 'rgba(255,68,102,0.6)' },
  { color: '#4499ff', glow: 'rgba(68,153,255,0.6)' },
  { color: '#44ee88', glow: 'rgba(68,238,136,0.6)' },
  { color: '#ffcc44', glow: 'rgba(255,204,68,0.6)' },
  { color: '#cc44ff', glow: 'rgba(204,68,255,0.6)' },
]

// ─────────────────────────────────────────────────────────────
// SEEDED RNG
// ─────────────────────────────────────────────────────────────
function makeRng(seed: number) {
  let s = ((seed ^ 0xdeadbeef) >>> 0) || 1
  function next() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 0x100000000 }
  function shuffle<T>(arr: T[]): T[] {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
    return a
  }
  return { next, shuffle }
}

// ─────────────────────────────────────────────────────────────
// SLIDE LOGIC
// ─────────────────────────────────────────────────────────────
function slide(stones: Stone[], n: number, dir: Dir): Stone[] {
  const next = stones.map(s => ({ ...s }))
  const unlocked = next.filter(s => !s.locked)

  if (dir === 'right') unlocked.sort((a, b) => b.col - a.col)
  if (dir === 'left')  unlocked.sort((a, b) => a.col - b.col)
  if (dir === 'down')  unlocked.sort((a, b) => b.row - a.row)
  if (dir === 'up')    unlocked.sort((a, b) => a.row - b.row)

  for (const stone of unlocked) {
    let r = stone.row, c = stone.col
    while (true) {
      const nr = r + (dir === 'down' ? 1 : dir === 'up' ? -1 : 0)
      const nc = c + (dir === 'right' ? 1 : dir === 'left' ? -1 : 0)
      if (nr < 0 || nr >= n || nc < 0 || nc >= n) break
      if (next.some(s => s.id !== stone.id && s.row === nr && s.col === nc)) break
      r = nr; c = nc
      if (r === stone.goalRow && c === stone.goalCol) break
    }
    stone.row = r; stone.col = c
    if (stone.row === stone.goalRow && stone.col === stone.goalCol) stone.locked = true
  }
  return next
}

function stateKey(stones: Stone[]): string {
  return stones.map(s => `${s.row},${s.col},${s.locked ? 1 : 0},${s.goalRow},${s.goalCol}`).join('|')
}

function didChange(a: Stone[], b: Stone[]): boolean {
  return a.some((s, i) => s.row !== b[i].row || s.col !== b[i].col || s.locked !== b[i].locked)
}

// ─────────────────────────────────────────────────────────────
// BFS — returns shortest path, or null if none within maxDepth
// ─────────────────────────────────────────────────────────────
function bfsSolve(initial: Stone[], n: number, maxDepth = 12): Dir[] | null {
  if (initial.every(s => s.locked)) return []
  const DIRS: Dir[] = ['up', 'down', 'left', 'right']
  type Node = { stones: Stone[]; path: Dir[] }
  const queue: Node[] = [{ stones: initial, path: [] }]
  const visited = new Set<string>([stateKey(initial)])

  while (queue.length > 0) {
    const { stones, path } = queue.shift()!
    if (path.length >= maxDepth) continue
    for (const dir of DIRS) {
      const next = slide(stones, n, dir)
      if (!didChange(stones, next)) continue
      const key = stateKey(next)
      if (visited.has(key)) continue
      visited.add(key)
      const newPath = [...path, dir]
      if (next.every(s => s.locked)) return newPath
      queue.push({ stones: next, path: newPath })
    }
  }
  return null
}

// ─────────────────────────────────────────────────────────────
// QUALITY SCORE — how many moves in solution lock >= 1 stone?
// Higher = more "productive" moves = more intuitive puzzle
// ─────────────────────────────────────────────────────────────
function qualityScore(stones: Stone[], n: number, solution: Dir[]): number {
  let sim = stones.map(s => ({ ...s }))
  let score = 0
  let prevLocked = 0
  for (const dir of solution) {
    const next = slide(sim, n, dir)
    const nowLocked = next.filter(s => s.locked).length
    if (nowLocked > prevLocked) score++
    prevLocked = nowLocked
    sim = next
  }
  return score
}

// ─────────────────────────────────────────────────────────────
// PUZZLE GENERATION
// ─────────────────────────────────────────────────────────────
function dateSeed(n: GridSize): number {
  const d = new Date()
  return (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) * 23 + n * 53
}
function dateKey(n: GridSize): string {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}-${n}`
}
function numStones(n: GridSize): number { return n === 5 ? 3 : n === 6 ? 4 : 5 }

function createPuzzle(n: GridSize): Puzzle {
  const base = dateSeed(n)
  const count = numStones(n)
  // Reduced maxPar so puzzles are shorter and feel more approachable
  const [minPar, maxPar, maxSearch] =
    n === 5 ? [2, 5, 7] : n === 6 ? [3, 6, 9] : [4, 7, 11]

  let bestPuzzle: Puzzle | null = null
  let bestScore = -1

  for (let attempt = 0; attempt < 1000; attempt++) {
    const rng = makeRng(base + attempt * 997)
    const shuffled = rng.shuffle(Array.from({ length: n * n }, (_, i) => i))
    const starts = shuffled.slice(0, count)
    const goals  = shuffled.slice(count, count * 2)

    // No stone at its own goal; no two stones share a start or goal cell
    if (starts.some((pos, i) => pos === goals[i])) continue
    if (new Set([...starts, ...goals]).size !== count * 2) continue

    const stones: Stone[] = starts.map((pos, i) => ({
      id: i, color: PALETTE[i].color, glow: PALETTE[i].glow,
      row: Math.floor(pos / n), col: pos % n,
      goalRow: Math.floor(goals[i] / n), goalCol: goals[i] % n,
      locked: false,
    }))

    const sol = bfsSolve(stones, n, maxSearch)
    if (!sol || sol.length < minPar || sol.length > maxPar) continue

    // Verify by replaying
    let check = stones.map(s => ({ ...s }))
    for (const d of sol) check = slide(check, n, d)
    if (!check.every(s => s.locked)) continue

    // Quality: prefer puzzles where most moves directly lock at least one stone
    const quality = qualityScore(stones, n, sol)
    // score = quality (primary) + shorter solution (tiebreak)
    const score = quality * 10 + (maxPar - sol.length)

    if (score > bestScore) {
      bestScore = score
      bestPuzzle = { n, stones, par: sol.length, solution: sol, dateKey: dateKey(n) }
    }

    // Accept early if quality ratio is high enough and we've tried enough attempts
    if (attempt >= 30 && quality >= Math.ceil(sol.length * 0.6)) break
  }

  if (bestPuzzle) return bestPuzzle

  // Fallback: trivially solvable in 1 move
  const fbStones: Stone[] = Array.from({ length: count }, (_, i) => ({
    id: i, color: PALETTE[i].color, glow: PALETTE[i].glow,
    row: i, col: 0, goalRow: i, goalCol: n - 1, locked: false,
  }))
  return { n, stones: fbStones, par: 1, solution: ['right'], dateKey: dateKey(n) }
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
function fmt(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
function countdown(): string {
  const now = new Date()
  const tom = new Date(now); tom.setDate(tom.getDate() + 1); tom.setHours(0, 0, 0, 0)
  const d = tom.getTime() - now.getTime()
  const h = Math.floor(d / 3600000), m = Math.floor((d % 3600000) / 60000), sv = Math.floor((d % 60000) / 1000)
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sv).padStart(2,'0')}`
}

const DIR_ARROW: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' }
const ANIM_MS = 240

// ─────────────────────────────────────────────────────────────
// APP
// ─────────────────────────────────────────────────────────────
export default function App() {
  const [size, setSize]           = useState<GridSize>(6)
  const [puzzle, setPuzzle]       = useState<Puzzle | null>(null)
  const [stones, setStones]       = useState<Stone[]>([])
  const [history, setHistory]     = useState<Stone[][]>([])
  const [moveLog, setMoveLog]     = useState<Dir[]>([])
  const [moves, setMoves]         = useState(0)
  const [won, setWon]             = useState(false)
  const [showWin, setShowWin]     = useState(false)
  const [showHelp, setShowHelp]   = useState(false)
  const [animating, setAnimating] = useState(false)
  const [solving, setSolving]     = useState(false)
  const [flashDir, setFlashDir]   = useState<Dir | null>(null)
  const [hintDir, setHintDir]     = useState<Dir | null>(null)
  const [hintUsed, setHintUsed]   = useState(false)
  const [mounted, setMounted]     = useState(false)
  const [elapsed, setElapsed]     = useState(0)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [streak, setStreak]       = useState(() => Number(localStorage.getItem('drift-streak') ?? 0))
  const [nextIn, setNextIn]       = useState(countdown)
  const [loading, setLoading]     = useState(true)

  const timerRef    = useRef<ReturnType<typeof setInterval> | null>(null)
  const animRef     = useRef<ReturnType<typeof setTimeout> | null>(null)
  const solveRef    = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelSolve = useRef(false)
  const touchStart  = useRef<{ x: number; y: number } | null>(null)

  // Generate puzzle on size change
  useEffect(() => {
    setLoading(true); setMounted(false)
    cancelSolve.current = true
    if (solveRef.current) clearTimeout(solveRef.current)
    setSolving(false)
    const t = setTimeout(() => {
      const p = createPuzzle(size)
      setPuzzle(p); setStones(p.stones.map(s => ({ ...s })))
      setHistory([]); setMoveLog([]); setMoves(0)
      setWon(false); setShowWin(false)
      setElapsed(0); setStartedAt(null)
      setFlashDir(null); setHintDir(null); setHintUsed(false)
      setLoading(false)
      setTimeout(() => setMounted(true), 60)
    }, 20)
    return () => clearTimeout(t)
  }, [size])

  // Countdown to next puzzle
  useEffect(() => {
    const id = setInterval(() => setNextIn(countdown()), 1000)
    return () => clearInterval(id)
  }, [])

  // Elapsed timer
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (startedAt && !won)
      timerRef.current = setInterval(() => setElapsed(Date.now() - startedAt), 500)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [startedAt, won])

  const makeMove = useCallback((dir: Dir) => {
    if (animating || won || solving || !puzzle) return
    const next = slide(stones, puzzle.n, dir)
    if (!didChange(stones, next)) return

    setStartedAt(t => t ?? Date.now())
    setHintDir(null)
    setAnimating(true)
    setFlashDir(dir)
    setHistory(h => [...h, stones.map(s => ({ ...s }))])
    setMoveLog(h => [...h.slice(-7), dir])
    setStones(next)
    setMoves(m => m + 1)

    if (animRef.current) clearTimeout(animRef.current)
    animRef.current = setTimeout(() => {
      setAnimating(false)
      setFlashDir(null)
      if (next.every(s => s.locked)) {
        setWon(true); setShowWin(true)
        if (timerRef.current) clearInterval(timerRef.current)
        const ns = streak + 1
        setStreak(ns)
        localStorage.setItem('drift-streak', String(ns))
      }
    }, ANIM_MS + 20)
  }, [animating, won, solving, puzzle, stones, streak])

  const undo = useCallback(() => {
    if (animating || won || solving || history.length === 0) return
    const prev = history[history.length - 1]
    setAnimating(true)
    setFlashDir(null); setHintDir(null)
    setStones(prev)
    setHistory(h => h.slice(0, -1))
    setMoveLog(h => h.slice(0, -1))
    if (animRef.current) clearTimeout(animRef.current)
    animRef.current = setTimeout(() => setAnimating(false), ANIM_MS + 20)
  }, [animating, won, solving, history])

  const reset = useCallback(() => {
    if (!puzzle) return
    cancelSolve.current = true
    if (solveRef.current) clearTimeout(solveRef.current)
    if (animRef.current) clearTimeout(animRef.current)
    setSolving(false); setAnimating(false)
    setFlashDir(null); setHintDir(null)
    setStones(puzzle.stones.map(s => ({ ...s })))
    setHistory([]); setMoveLog([]); setMoves(0)
    setWon(false); setShowWin(false)
    setElapsed(0); setStartedAt(null)
  }, [puzzle])

  // Hint: run BFS from CURRENT board state — always gives a valid next move
  const showHint = useCallback(() => {
    if (!puzzle || won || solving) return
    setHintUsed(true)
    const sol = bfsSolve(stones, puzzle.n, 12)
    if (sol && sol.length > 0) {
      setHintDir(sol[0])
    } else {
      // Already solved or no solution reachable — show nothing
      setHintDir(null)
    }
  }, [puzzle, won, solving, stones])

  // Watch Solve: animate the BFS-optimal solution from current position
  const watchSolve = useCallback(() => {
    if (!puzzle || won || solving) return
    const sol = bfsSolve(stones, puzzle.n, 15)
    if (!sol || sol.length === 0) return

    // Pre-compute all board snapshots so we don't depend on React state mid-animation
    const snapshots: Array<{ stones: Stone[]; dir: Dir }> = []
    let sim = stones.map(s => ({ ...s }))
    for (const dir of sol) {
      sim = slide(sim, puzzle.n, dir)
      snapshots.push({ stones: sim.map(s => ({ ...s })), dir })
    }

    cancelSolve.current = false
    setSolving(true)
    setHintDir(null)
    setStartedAt(t => t ?? Date.now())

    let idx = 0
    const step = () => {
      if (cancelSolve.current || idx >= snapshots.length) { setSolving(false); return }
      const { stones: nextStones, dir } = snapshots[idx]

      setAnimating(true)
      setFlashDir(dir)
      setStones(nextStones)
      setMoveLog(log => [...log.slice(-7), dir])
      setMoves(m => m + 1)

      solveRef.current = setTimeout(() => {
        if (cancelSolve.current) { setSolving(false); setAnimating(false); setFlashDir(null); return }
        setAnimating(false)
        setFlashDir(null)

        if (nextStones.every(s => s.locked)) {
          setWon(true); setShowWin(true)
          setSolving(false)
          if (timerRef.current) clearInterval(timerRef.current)
          return
        }
        idx++
        step()
      }, ANIM_MS + 100)
    }

    solveRef.current = setTimeout(step, 300)
  }, [puzzle, won, solving, stones])

  // Keyboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (solving) return
      const map: Record<string, Dir> = {
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', s: 'down', a: 'left', d: 'right',
      }
      if (map[e.key]) { e.preventDefault(); makeMove(map[e.key]) }
      if (e.key === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo() }
      if (e.key === 'r') reset()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [makeMove, undo, reset, solving])

  // Touch swipe on grid
  const onTouchStart = (e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current || solving) return
    const dx = e.changedTouches[0].clientX - touchStart.current.x
    const dy = e.changedTouches[0].clientY - touchStart.current.y
    touchStart.current = null
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return
    if (Math.abs(dx) >= Math.abs(dy)) makeMove(dx > 0 ? 'right' : 'left')
    else makeMove(dy > 0 ? 'down' : 'up')
  }

  if (!puzzle) return null

  const n = puzzle.n
  const cellPx  = n === 5 ? 88 : n === 6 ? 74 : 62
  const stonePx = Math.round(cellPx * 0.56)
  const offset  = Math.round((cellPx - stonePx) / 2)
  const gridPx  = cellPx * n
  const locked  = stones.filter(s => s.locked).length
  const count   = numStones(n)
  const parDiff = moves - puzzle.par
  const parLabel = won
    ? parDiff <= -2 ? 'Eagle' : parDiff === -1 ? 'Birdie' : parDiff === 0 ? 'Par' : parDiff === 1 ? 'Bogey' : `+${parDiff}`
    : moves === 0 ? `Par ${puzzle.par}` : parDiff === 0 ? 'At par' : parDiff < 0 ? `${parDiff}` : `+${parDiff}`
  const parColor = !won && moves === 0 ? 'var(--muted)' : parDiff < 0 ? '#44ee88' : parDiff === 0 ? '#ffcc44' : '#ff6655'

  return (
    <div className="app">
      {/* HEADER */}
      <header className="hdr">
        <div className="logo">
          <div className="logo-orbs">
            {PALETTE.slice(0, 3).map((p, i) => (
              <span key={i} className="logo-orb" style={{ background: p.color, boxShadow: `0 0 8px ${p.glow}`, animationDelay: `${i * 0.4}s` }} />
            ))}
          </div>
          <div>
            <h1 className="logo-title">DRIFT</h1>
            <p className="logo-sub">Daily Slide Puzzle</p>
          </div>
        </div>
        <div className="hdr-actions">
          <button className="icon-btn" onClick={() => setShowHelp(true)} title="How to play">?</button>
        </div>
      </header>

      {/* STATS */}
      <div className="stats-row">
        {[
          { l: 'Time',   v: fmt(elapsed),     mono: true,  color: undefined },
          { l: 'Moves',  v: String(moves),     mono: true,  color: undefined },
          { l: 'Par',    v: parLabel,           mono: false, color: parColor },
          { l: 'Streak', v: `${streak}`,        mono: true,  color: undefined },
          { l: 'Next',   v: nextIn,             mono: true,  color: undefined },
        ].map(({ l, v, mono, color }) => (
          <div className="stat" key={l}>
            <span className="stat-l">{l}</span>
            <span className={`stat-v${mono ? ' mono' : ''}`} style={color ? { color } : undefined}>{v}</span>
          </div>
        ))}
      </div>

      {/* PROGRESS */}
      <div className="progress-row">
        {stones.map((s) => (
          <span
            key={s.id}
            className={`prog-dot${s.locked ? ' prog-locked' : ''}`}
            style={s.locked ? { background: s.color, boxShadow: `0 0 8px ${s.glow}` } : { borderColor: s.color }}
          />
        ))}
        <span className="prog-label">{locked}/{count} locked</span>
      </div>

      {/* SIZE PICKER */}
      <div className="size-row">
        {([5, 6, 7] as GridSize[]).map(gs => (
          <button key={gs} className={`size-btn${size === gs ? ' active' : ''}`} onClick={() => setSize(gs)}>
            {gs}×{gs}
          </button>
        ))}
      </div>

      {/* GRID */}
      <div className="grid-wrap" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {loading ? (
          <div className="loading-box" style={{ width: gridPx, height: gridPx }}>
            <div className="spinner" />
            <p className="loading-text">Generating puzzle…</p>
          </div>
        ) : (
          <div className="grid" style={{ width: gridPx, height: gridPx }}>
            {/* Grid cells */}
            {Array.from({ length: n }, (_, r) =>
              Array.from({ length: n }, (_, c) => (
                <div key={`${r}-${c}`} className="grid-cell"
                  style={{ left: c * cellPx, top: r * cellPx, width: cellPx, height: cellPx }} />
              ))
            )}

            {/* Goal rings — labeled with stone number */}
            {stones.map(s => (
              <div key={`g${s.id}`}
                className={`goal${s.locked ? ' goal-done' : ' goal-wait'}`}
                style={{
                  left: s.goalCol * cellPx + offset,
                  top:  s.goalRow * cellPx + offset,
                  width: stonePx, height: stonePx,
                  borderColor: s.color,
                  boxShadow: `0 0 10px ${s.glow}`,
                }}
              >
                <span className="goal-label" style={{ color: s.color }}>{s.id + 1}</span>
              </div>
            ))}

            {/* Stones — labeled with matching number */}
            {stones.map(s => (
              <div key={`s${s.id}`}
                className={`stone${s.locked ? ' stone-locked' : ''}${won ? ' stone-win' : ''}`}
                style={{
                  left:   s.col * cellPx + offset,
                  top:    s.row * cellPx + offset,
                  width:  stonePx,
                  height: stonePx,
                  background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${s.color} 50%, white), ${s.color})`,
                  boxShadow: s.locked
                    ? `0 0 0 2.5px ${s.color}, 0 0 20px ${s.glow}, 0 0 40px ${s.glow}`
                    : `0 0 12px ${s.glow}, 0 2px 8px rgba(0,0,0,0.4)`,
                  transition: mounted
                    ? `left ${ANIM_MS}ms cubic-bezier(0.15,0,0,1), top ${ANIM_MS}ms cubic-bezier(0.15,0,0,1), opacity .35s, box-shadow .25s`
                    : 'opacity .4s',
                  opacity: mounted ? 1 : 0,
                }}
              >
                <span className="stone-label">{s.id + 1}</span>
              </div>
            ))}

            {/* Direction flash overlay */}
            {flashDir && (
              <div className={`slide-flash slide-flash-${flashDir}`} key={flashDir + Date.now()}>
                <span>{DIR_ARROW[flashDir]}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MOVE TRAIL */}
      {moveLog.length > 0 && (
        <div className="move-trail">
          {moveLog.map((d, i) => (
            <span key={i} className="trail-arrow" style={{ opacity: 0.3 + (i / moveLog.length) * 0.7 }}>
              {DIR_ARROW[d]}
            </span>
          ))}
        </div>
      )}

      {/* D-PAD */}
      <div className="dpad">
        <div className="dpad-row">
          <button
            className={`dpad-btn${flashDir === 'up' ? ' flash' : ''}${hintDir === 'up' ? ' hint' : ''}`}
            onClick={() => makeMove('up')} aria-label="Up" disabled={solving}>↑</button>
        </div>
        <div className="dpad-row">
          {(['left', 'down', 'right'] as Dir[]).map(dir => (
            <button key={dir}
              className={`dpad-btn${flashDir === dir ? ' flash' : ''}${hintDir === dir ? ' hint' : ''}`}
              onClick={() => makeMove(dir)} aria-label={dir} disabled={solving}>
              {DIR_ARROW[dir]}
            </button>
          ))}
        </div>
      </div>

      {/* ACTIONS */}
      <div className="action-row">
        <button className="action-btn" onClick={undo} disabled={history.length === 0 || won || solving}>↩ Undo</button>
        <button className="action-btn" onClick={reset}>↺ Reset</button>
        <button
          className={`action-btn hint-btn${hintUsed ? ' hint-used' : ''}`}
          onClick={showHint}
          disabled={won || solving}
          title="Show next optimal move"
        >
          {hintDir ? `Go ${DIR_ARROW[hintDir]}` : '💡 Hint'}
        </button>
        <button
          className={`action-btn solve-btn${solving ? ' active' : ''}`}
          onClick={() => {
            if (solving) {
              cancelSolve.current = true
              if (solveRef.current) clearTimeout(solveRef.current)
              setSolving(false)
            } else {
              watchSolve()
            }
          }}
          disabled={won && !solving}
          title={solving ? 'Stop' : 'Watch optimal solution'}
        >
          {solving ? '⏹ Stop' : '▶ Solve'}
        </button>
      </div>
      <p className="kb-hint">Arrow keys · WASD · Ctrl+Z undo · R reset · Swipe on grid</p>

      {/* WIN OVERLAY */}
      {showWin && (
        <div className="overlay" onClick={() => setShowWin(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="win-orbs">
              {stones.map((s, i) => (
                <span key={s.id} className="win-orb"
                  style={{ background: s.color, boxShadow: `0 0 18px ${s.glow}`, animationDelay: `${i * 0.07}s` }} />
              ))}
            </div>
            <h2 className="modal-title">Locked In</h2>
            <p className="modal-sub">All stones found their mark.</p>
            <div className="modal-score" style={{ color: parDiff <= 0 ? '#44ee88' : '#ffcc44' }}>{parLabel}</div>
            <div className="modal-grid">
              {[
                { l: 'Time',   v: fmt(elapsed) },
                { l: 'Moves',  v: String(moves) },
                { l: 'Par',    v: String(puzzle.par) },
                { l: 'Streak', v: String(streak) },
              ].map(({ l, v }) => (
                <div className="mstat" key={l}>
                  <span className="mstat-l">{l}</span>
                  <span className="mstat-v">{v}</span>
                </div>
              ))}
            </div>
            <div className="win-trail">
              {moveLog.map((d, i) => <span key={i} className="trail-arrow" style={{opacity:0.5+i/moveLog.length*0.5}}>{DIR_ARROW[d]}</span>)}
            </div>
            <p className="modal-next">Next puzzle in <span className="mono">{nextIn}</span></p>
            <button className="modal-btn" onClick={() => setShowWin(false)}>Continue</button>
          </div>
        </div>
      )}

      {/* HELP OVERLAY */}
      {showHelp && (
        <div className="overlay" onClick={() => setShowHelp(false)}>
          <div className="modal help-modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title" style={{ fontSize: 26, textAlign: 'left', marginBottom: 10 }}>How to Play</h2>
            <p className="help-intro">Slide all stones at once. Lock each numbered stone onto its matching numbered ring.</p>
            <div className="rules">
              {[
                { icon: '↕↔', t: <>Tap an arrow (or keyboard/swipe) to <strong>slide all unlocked stones</strong> that direction at once</> },
                { icon: '🔒', t: <>A stone <strong>locks permanently</strong> the instant it lands on its matching numbered goal ring</> },
                { icon: '🧱', t: <>Stones <strong>block each other</strong> — use locked stones as walls to position others</> },
                { icon: '⭐', t: <>Beat the <strong>par</strong> move count for Eagle or Birdie. Undo is always free.</> },
                { icon: '💡', t: <><strong>Hint</strong> shows the optimal next move from wherever you are. <strong>Solve</strong> plays through the full solution.</> },
              ].map(({ icon, t }, i) => (
                <div className="rule" key={i}>
                  <span className="rule-icon">{icon}</span>
                  <span className="rule-text">{t}</span>
                </div>
              ))}
            </div>
            <div className="help-keys">
              <span>↑↓←→ or WASD</span><span>·</span>
              <span>Ctrl+Z undo</span><span>·</span>
              <span>R reset</span><span>·</span>
              <span>Swipe grid</span>
            </div>
            <button className="modal-btn" style={{ marginTop: 20 }} onClick={() => setShowHelp(false)}>Let's go!</button>
          </div>
        </div>
      )}
    </div>
  )
}
