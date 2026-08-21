import { useState, useEffect, useCallback, useRef } from 'react'

type Dir = 'up' | 'down' | 'left' | 'right'
type GridSize = 5 | 6 | 7

interface Stone {
  id: number; color: string; glow: string
  row: number; col: number; goalRow: number; goalCol: number; locked: boolean
}
interface Puzzle {
  n: GridSize; stones: Stone[]; par: number; solution: Dir[]; dateKey: string
}
interface SizeStats { wins: number; bestTimeMs: number | null; bestMoves: number | null }

const PALETTE = [
  { color: '#ff4466', glow: 'rgba(255,68,102,0.6)' },
  { color: '#4499ff', glow: 'rgba(68,153,255,0.6)' },
  { color: '#44ee88', glow: 'rgba(68,238,136,0.6)' },
  { color: '#ffcc44', glow: 'rgba(255,204,68,0.6)' },
  { color: '#cc44ff', glow: 'rgba(204,68,255,0.6)' },
]

// ── RNG ──────────────────────────────────────────────────────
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

// ── SLIDE / BFS ───────────────────────────────────────────────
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
function stateKey(stones: Stone[]) {
  return stones.map(s => `${s.row},${s.col},${s.locked?1:0},${s.goalRow},${s.goalCol}`).join('|')
}
function didChange(a: Stone[], b: Stone[]) {
  return a.some((s, i) => s.row !== b[i].row || s.col !== b[i].col || s.locked !== b[i].locked)
}
function bfsSolve(initial: Stone[], n: number, maxDepth = 12): Dir[] | null {
  if (initial.every(s => s.locked)) return []
  const DIRS: Dir[] = ['up', 'down', 'left', 'right']
  const queue: { stones: Stone[]; path: Dir[] }[] = [{ stones: initial, path: [] }]
  const visited = new Set([stateKey(initial)])
  while (queue.length > 0) {
    const { stones, path } = queue.shift()!
    if (path.length >= maxDepth) continue
    for (const dir of DIRS) {
      const next = slide(stones, n, dir)
      if (!didChange(stones, next)) continue
      const key = stateKey(next); if (visited.has(key)) continue
      visited.add(key)
      const p = [...path, dir]
      if (next.every(s => s.locked)) return p
      queue.push({ stones: next, path: p })
    }
  }
  return null
}
function qualityScore(stones: Stone[], n: number, sol: Dir[]) {
  let sim = stones.map(s => ({ ...s })); let q = 0, prev = 0
  for (const dir of sol) {
    const nxt = slide(sim, n, dir); const now = nxt.filter(s => s.locked).length
    if (now > prev) q++; prev = now; sim = nxt
  }
  return q
}

// ── PUZZLE GENERATION ─────────────────────────────────────────
function dateSeed(n: GridSize) {
  const d = new Date()
  return (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) * 23 + n * 53
}
function dateKey(n: GridSize) {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}-${n}`
}
function numStones(n: GridSize) { return n === 5 ? 3 : n === 6 ? 4 : 5 }

function createPuzzle(n: GridSize): Puzzle {
  const base = dateSeed(n), count = numStones(n)
  const [minPar, maxPar, maxSearch] = n === 5 ? [2, 5, 7] : n === 6 ? [3, 6, 9] : [4, 7, 11]
  let best: Puzzle | null = null; let bestScore = -1
  for (let attempt = 0; attempt < 1000; attempt++) {
    const rng = makeRng(base + attempt * 997)
    const shuffled = rng.shuffle(Array.from({ length: n * n }, (_, i) => i))
    const starts = shuffled.slice(0, count), goals = shuffled.slice(count, count * 2)
    if (starts.some((pos, i) => pos === goals[i])) continue
    if (new Set([...starts, ...goals]).size !== count * 2) continue
    const stones: Stone[] = starts.map((pos, i) => ({
      id: i, color: PALETTE[i].color, glow: PALETTE[i].glow,
      row: Math.floor(pos / n), col: pos % n,
      goalRow: Math.floor(goals[i] / n), goalCol: goals[i] % n, locked: false,
    }))
    const sol = bfsSolve(stones, n, maxSearch)
    if (!sol || sol.length < minPar || sol.length > maxPar) continue
    let check = stones.map(s => ({ ...s }))
    for (const d of sol) check = slide(check, n, d)
    if (!check.every(s => s.locked)) continue
    const q = qualityScore(stones, n, sol)
    const score = q * 10 + (maxPar - sol.length)
    if (score > bestScore) { bestScore = score; best = { n, stones, par: sol.length, solution: sol, dateKey: dateKey(n) } }
    if (attempt >= 30 && q >= Math.ceil(sol.length * 0.6)) break
  }
  if (best) return best
  const fb: Stone[] = Array.from({ length: count }, (_, i) => ({
    id: i, color: PALETTE[i].color, glow: PALETTE[i].glow,
    row: i, col: 0, goalRow: i, goalCol: n - 1, locked: false,
  }))
  return { n, stones: fb, par: 1, solution: ['right'], dateKey: dateKey(n) }
}

// ── STORAGE HELPERS ───────────────────────────────────────────
function loadSizeStats(n: GridSize): SizeStats {
  try { return JSON.parse(localStorage.getItem(`drift-stats-${n}`) || 'null') || { wins: 0, bestTimeMs: null, bestMoves: null } }
  catch { return { wins: 0, bestTimeMs: null, bestMoves: null } }
}
function saveSizeStats(n: GridSize, timeMs: number, moves: number) {
  const s = loadSizeStats(n)
  localStorage.setItem(`drift-stats-${n}`, JSON.stringify({
    wins: (s.wins || 0) + 1,
    bestTimeMs: s.bestTimeMs !== null ? Math.min(s.bestTimeMs, timeMs) : timeMs,
    bestMoves: s.bestMoves !== null ? Math.min(s.bestMoves, moves) : moves,
  }))
}

// ── HELPERS ───────────────────────────────────────────────────
function fmt(ms: number) {
  const s = Math.floor(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`
}
function countdown() {
  const now = new Date(), tom = new Date(now)
  tom.setDate(tom.getDate() + 1); tom.setHours(0, 0, 0, 0)
  const d = tom.getTime() - now.getTime()
  const h = Math.floor(d / 3600000), m = Math.floor((d % 3600000) / 60000), sv = Math.floor((d % 60000) / 1000)
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sv).padStart(2,'0')}`
}
function todayLabel() {
  return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const DIR_ARROW: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' }
const ANIM_MS = 240

interface ConfettiPiece { left: number; color: string; delay: number; dur: number; size: number; rot: number }

// ── APP ───────────────────────────────────────────────────────
export default function App() {
  const [size, setSize]             = useState<GridSize>(6)
  const [puzzle, setPuzzle]         = useState<Puzzle | null>(null)
  const [stones, setStones]         = useState<Stone[]>([])
  const [history, setHistory]       = useState<Stone[][]>([])
  const [moveLog, setMoveLog]       = useState<Dir[]>([])
  const [moves, setMoves]           = useState(0)
  const [won, setWon]               = useState(false)
  const [showWin, setShowWin]       = useState(false)
  const [showHelp, setShowHelp]     = useState(false)
  const [showStats, setShowStats]   = useState(false)
  const [animating, setAnimating]   = useState(false)
  const [solving, setSolving]       = useState(false)
  const [flashDir, setFlashDir]     = useState<Dir | null>(null)
  const [previewDir, setPreviewDir] = useState<Dir | null>(null)
  const [hintDir, setHintDir]       = useState<Dir | null>(null)
  const [hintUsed, setHintUsed]     = useState(false)
  const [mounted, setMounted]       = useState(false)
  const [elapsed, setElapsed]       = useState(0)
  const [startedAt, setStartedAt]   = useState<number | null>(null)
  const [streak, setStreak]         = useState(() => Number(localStorage.getItem('drift-streak') ?? 0))
  const [bestStreak, setBestStreak] = useState(() => Number(localStorage.getItem('drift-best-streak') ?? 0))
  const [nextIn, setNextIn]         = useState(countdown)
  const [loading, setLoading]       = useState(true)
  const [theme, setTheme]           = useState<'dark' | 'light'>(() =>
    (localStorage.getItem('drift-theme') as 'dark' | 'light') || 'dark')
  const [copied, setCopied]         = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [statsData, setStatsData]   = useState<Record<GridSize, SizeStats>>({
    5: loadSizeStats(5), 6: loadSizeStats(6), 7: loadSizeStats(7),
  })

  const timerRef      = useRef<ReturnType<typeof setInterval> | null>(null)
  const animRef       = useRef<ReturnType<typeof setTimeout> | null>(null)
  const solveRef      = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelSolve   = useRef(false)
  const touchStart    = useRef<{ x: number; y: number } | null>(null)
  const winRecorded   = useRef(false)
  const confettiPieces = useRef<ConfettiPiece[]>([])

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('drift-theme', theme)
  }, [theme])

  // Generate puzzle on size change
  useEffect(() => {
    setLoading(true); setMounted(false)
    cancelSolve.current = true
    if (solveRef.current) clearTimeout(solveRef.current)
    setSolving(false); winRecorded.current = false
    const t = setTimeout(() => {
      const p = createPuzzle(size)
      setPuzzle(p); setStones(p.stones.map(s => ({ ...s })))
      setHistory([]); setMoveLog([]); setMoves(0)
      setWon(false); setShowWin(false)
      setElapsed(0); setStartedAt(null)
      setFlashDir(null); setHintDir(null); setHintUsed(false); setPreviewDir(null)
      setLoading(false)
      setTimeout(() => setMounted(true), 60)
    }, 20)
    return () => clearTimeout(t)
  }, [size])

  // Record win stats and trigger confetti
  useEffect(() => {
    if (!won || !puzzle || winRecorded.current) return
    winRecorded.current = true

    // Confetti burst
    confettiPieces.current = Array.from({ length: 40 }, (_, i) => ({
      left: 5 + Math.random() * 90,
      color: PALETTE[i % PALETTE.length].color,
      delay: Math.random() * 0.6,
      dur: 1.6 + Math.random() * 1.4,
      size: 6 + Math.random() * 9,
      rot: Math.random() * 360,
    }))
    setShowConfetti(true)
    const ct = setTimeout(() => setShowConfetti(false), 4000)

    // Persist stats
    saveSizeStats(puzzle.n, elapsed, moves)
    setStatsData({ 5: loadSizeStats(5), 6: loadSizeStats(6), 7: loadSizeStats(7) })

    return () => clearTimeout(ct)
  }, [won]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const id = setInterval(() => setNextIn(countdown()), 1000)
    return () => clearInterval(id)
  }, [])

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
    setHintDir(null); setPreviewDir(null)
    setAnimating(true); setFlashDir(dir)
    setHistory(h => [...h, stones.map(s => ({ ...s }))])
    setMoveLog(h => [...h.slice(-7), dir])
    setStones(next); setMoves(m => m + 1)
    if (animRef.current) clearTimeout(animRef.current)
    animRef.current = setTimeout(() => {
      setAnimating(false); setFlashDir(null)
      if (next.every(s => s.locked)) {
        setWon(true); setShowWin(true)
        if (timerRef.current) clearInterval(timerRef.current)
        const ns = streak + 1; setStreak(ns)
        localStorage.setItem('drift-streak', String(ns))
        if (ns > bestStreak) { setBestStreak(ns); localStorage.setItem('drift-best-streak', String(ns)) }
      }
    }, ANIM_MS + 20)
  }, [animating, won, solving, puzzle, stones, streak, bestStreak])

  const undo = useCallback(() => {
    if (animating || won || solving || history.length === 0) return
    setAnimating(true); setFlashDir(null); setHintDir(null)
    setStones(history[history.length - 1])
    setHistory(h => h.slice(0, -1)); setMoveLog(h => h.slice(0, -1))
    if (animRef.current) clearTimeout(animRef.current)
    animRef.current = setTimeout(() => setAnimating(false), ANIM_MS + 20)
  }, [animating, won, solving, history])

  const reset = useCallback(() => {
    if (!puzzle) return
    cancelSolve.current = true
    if (solveRef.current) clearTimeout(solveRef.current)
    if (animRef.current) clearTimeout(animRef.current)
    setSolving(false); setAnimating(false)
    setFlashDir(null); setHintDir(null); setPreviewDir(null)
    setStones(puzzle.stones.map(s => ({ ...s })))
    setHistory([]); setMoveLog([]); setMoves(0)
    setWon(false); setShowWin(false); setElapsed(0); setStartedAt(null)
    winRecorded.current = false
  }, [puzzle])

  const showHint = useCallback(() => {
    if (!puzzle || won || solving) return
    setHintUsed(true)
    const sol = bfsSolve(stones, puzzle.n, 15)
    if (sol && sol.length > 0) { setHintDir(sol[0]); return }
    setHintDir(puzzle.solution[0])
  }, [puzzle, won, solving, stones])

  const watchSolve = useCallback(() => {
    if (!puzzle || solving) return
    let sol = bfsSolve(stones, puzzle.n, 15)
    let startSt = stones
    if (!sol) {
      sol = puzzle.solution; startSt = puzzle.stones
      setStones(puzzle.stones.map(s => ({ ...s })))
      setHistory([]); setMoveLog([]); setMoves(0)
      setFlashDir(null); setHintDir(null)
      winRecorded.current = false
    }
    if (sol.length === 0) return
    const snaps: { stones: Stone[]; dir: Dir }[] = []
    let sim = startSt.map(s => ({ ...s }))
    for (const dir of sol) { sim = slide(sim, puzzle.n, dir); snaps.push({ stones: sim.map(s => ({ ...s })), dir }) }
    cancelSolve.current = false; setSolving(true); setHintDir(null)
    setStartedAt(t => t ?? Date.now())
    let idx = 0
    const step = () => {
      if (cancelSolve.current || idx >= snaps.length) { setSolving(false); return }
      const { stones: ns, dir } = snaps[idx]
      setAnimating(true); setFlashDir(dir); setStones(ns)
      setMoveLog(log => [...log.slice(-7), dir]); setMoves(m => m + 1)
      solveRef.current = setTimeout(() => {
        if (cancelSolve.current) { setSolving(false); setAnimating(false); setFlashDir(null); return }
        setAnimating(false); setFlashDir(null)
        if (ns.every(s => s.locked)) {
          setWon(true); setShowWin(true); setSolving(false)
          if (timerRef.current) clearInterval(timerRef.current)
          return
        }
        idx++; step()
      }, ANIM_MS + 100)
    }
    solveRef.current = setTimeout(step, 350)
  }, [puzzle, won, solving, stones])

  const shareResult = useCallback(() => {
    if (!puzzle) return
    const d = todayLabel()
    const trail = moveLog.map(dir => DIR_ARROW[dir]).join('')
    const parDiff = moves - puzzle.par
    const rating = parDiff <= -2 ? 'Eagle' : parDiff === -1 ? 'Birdie' : parDiff === 0 ? 'Par' : `+${parDiff}`
    const text = `DRIFT ${d} (${puzzle.n}×${puzzle.n})\n${trail}\n${moves} moves · ${rating} · ${fmt(elapsed)} · 🔥${streak}\nhttps://luppole.github.io/drift-game/`
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }, [puzzle, moveLog, moves, elapsed, streak])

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
  const count   = numStones(n)
  const locked  = stones.filter(s => s.locked).length
  const parDiff = moves - puzzle.par
  const parLabel = won
    ? parDiff <= -2 ? 'Eagle' : parDiff === -1 ? 'Birdie' : parDiff === 0 ? 'Par' : parDiff === 1 ? 'Bogey' : `+${parDiff}`
    : moves === 0 ? `Par ${puzzle.par}` : parDiff === 0 ? 'At par' : parDiff < 0 ? `${parDiff}` : `+${parDiff}`
  const parColor = !won && moves === 0 ? 'var(--muted)' : parDiff < 0 ? '#44ee88' : parDiff === 0 ? '#ffcc44' : '#ff6655'
  const canPreview = !animating && !won && !solving
  const previewStones = canPreview && previewDir ? slide(stones, puzzle.n, previewDir) : null

  const dpadBtn = (dir: Dir) => (
    <button key={dir}
      className={`dpad-btn${flashDir === dir ? ' flash' : ''}${hintDir === dir ? ' hint' : ''}`}
      onClick={() => { setPreviewDir(null); makeMove(dir) }}
      onMouseEnter={() => canPreview && setPreviewDir(dir)}
      onMouseLeave={() => setPreviewDir(null)}
      disabled={solving} aria-label={dir}
    >{DIR_ARROW[dir]}</button>
  )

  return (
    <div className="app">
      {/* CONFETTI */}
      {showConfetti && (
        <div className="confetti-wrap" aria-hidden>
          {confettiPieces.current.map((p, i) => (
            <div key={i} className="confetti-piece" style={{
              left: `${p.left}%`, width: p.size, height: p.size,
              background: p.color, transform: `rotate(${p.rot}deg)`,
              animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
            }} />
          ))}
        </div>
      )}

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
          <button className="icon-btn" onClick={() => { setStatsData({ 5: loadSizeStats(5), 6: loadSizeStats(6), 7: loadSizeStats(7) }); setShowStats(true) }} title="Stats">▤</button>
          <button className="icon-btn" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title="Toggle theme">
            {theme === 'dark' ? '☀' : '◑'}
          </button>
          <button className="icon-btn" onClick={() => setShowHelp(true)} title="How to play">?</button>
        </div>
      </header>

      {/* STATS BAR */}
      <div className="stats-row">
        {([
          { l: 'Time',   v: fmt(elapsed),   mono: true,  color: undefined },
          { l: 'Moves',  v: String(moves),  mono: true,  color: undefined },
          { l: 'Par',    v: parLabel,        mono: false, color: parColor },
          { l: 'Streak', v: `🔥 ${streak}`, mono: false, color: undefined },
          { l: 'Next',   v: nextIn,          mono: true,  color: undefined },
        ] as { l: string; v: string; mono: boolean; color: string | undefined }[]).map(({ l, v, mono, color }) => (
          <div className="stat" key={l}>
            <span className="stat-l">{l}</span>
            <span className={`stat-v${mono ? ' mono' : ''}`} style={color ? { color } : undefined}>{v}</span>
          </div>
        ))}
      </div>

      {/* PROGRESS DOTS */}
      <div className="progress-row">
        {stones.map(s => (
          <span key={s.id} className={`prog-dot${s.locked ? ' prog-locked' : ''}`}
            style={s.locked ? { background: s.color, boxShadow: `0 0 8px ${s.glow}` } : { borderColor: s.color }} />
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
            <div className="spinner" /><p className="loading-text">Generating puzzle…</p>
          </div>
        ) : (
          <div className="grid" style={{ width: gridPx, height: gridPx }}>
            {Array.from({ length: n }, (_, r) =>
              Array.from({ length: n }, (_, c) => (
                <div key={`${r}-${c}`} className="grid-cell"
                  style={{ left: c * cellPx, top: r * cellPx, width: cellPx, height: cellPx }} />
              ))
            )}
            {/* Connector lines */}
            <svg style={{ position: 'absolute', inset: 0, width: gridPx, height: gridPx, pointerEvents: 'none', overflow: 'visible', zIndex: 1 }}>
              {stones.filter(s => !s.locked).map(s => (
                <line key={s.id}
                  x1={s.col * cellPx + cellPx / 2} y1={s.row * cellPx + cellPx / 2}
                  x2={s.goalCol * cellPx + cellPx / 2} y2={s.goalRow * cellPx + cellPx / 2}
                  stroke={s.color} strokeWidth={1.5} strokeDasharray="5 4" opacity={0.2} strokeLinecap="round"
                />
              ))}
            </svg>
            {/* Goal rings */}
            {stones.map(s => (
              <div key={`g${s.id}`}
                className={`goal${s.locked ? ' goal-done' : ' goal-wait'}`}
                style={{
                  left: s.goalCol * cellPx + offset, top: s.goalRow * cellPx + offset,
                  width: stonePx, height: stonePx, borderColor: s.color, boxShadow: `0 0 10px ${s.glow}`,
                }}
              ><span className="goal-label" style={{ color: s.color }}>{s.id + 1}</span></div>
            ))}
            {/* Ghost preview */}
            {previewStones && previewStones.map((gs, i) => {
              const s = stones[i]
              if (gs.row === s.row && gs.col === s.col) return null
              return (
                <div key={`ghost${gs.id}`}
                  className={`stone-ghost${gs.locked ? ' ghost-lock' : ''}`}
                  style={{
                    left: gs.col * cellPx + offset, top: gs.row * cellPx + offset,
                    width: stonePx, height: stonePx, background: gs.color,
                    boxShadow: gs.locked ? `0 0 14px ${gs.glow}` : undefined,
                  }}
                />
              )
            })}
            {/* Stones */}
            {stones.map(s => (
              <div key={`s${s.id}`}
                className={`stone${s.locked ? ' stone-locked' : ''}${won ? ' stone-win' : ''}`}
                style={{
                  left: s.col * cellPx + offset, top: s.row * cellPx + offset,
                  width: stonePx, height: stonePx,
                  background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${s.color} 50%, white), ${s.color})`,
                  boxShadow: s.locked
                    ? `0 0 0 2.5px ${s.color}, 0 0 20px ${s.glow}, 0 0 40px ${s.glow}`
                    : `0 0 12px ${s.glow}, 0 2px 8px rgba(0,0,0,0.4)`,
                  transition: mounted
                    ? `left ${ANIM_MS}ms cubic-bezier(0.15,0,0,1), top ${ANIM_MS}ms cubic-bezier(0.15,0,0,1), opacity .35s, box-shadow .25s`
                    : 'opacity .4s',
                  opacity: mounted ? 1 : 0,
                }}
              ><span className="stone-label">{s.id + 1}</span></div>
            ))}
            {flashDir && (
              <div className={`slide-flash slide-flash-${flashDir}`} key={`flash-${moves}`}>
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
            <span key={i} className="trail-arrow" style={{ opacity: 0.3 + (i / moveLog.length) * 0.7 }}>{DIR_ARROW[d]}</span>
          ))}
        </div>
      )}

      {/* D-PAD */}
      <div className="dpad">
        <div className="dpad-row">{dpadBtn('up')}</div>
        <div className="dpad-row">{dpadBtn('left')}{dpadBtn('down')}{dpadBtn('right')}</div>
      </div>

      {/* ACTIONS */}
      <div className="action-row">
        <button className="action-btn" onClick={undo} disabled={history.length === 0 || won || solving}>↩ Undo</button>
        <button className="action-btn" onClick={reset}>↺ Reset</button>
        <button className={`action-btn hint-btn${hintUsed ? ' hint-used' : ''}`}
          onClick={showHint} disabled={won || solving}>
          {hintDir ? `Go ${DIR_ARROW[hintDir]}` : '💡 Hint'}
        </button>
        <button className={`action-btn solve-btn${solving ? ' active' : ''}`}
          onClick={() => { if (solving) { cancelSolve.current = true; if (solveRef.current) clearTimeout(solveRef.current); setSolving(false) } else watchSolve() }}
          disabled={won && !solving}>
          {solving ? '⏹ Stop' : '▶ Solve'}
        </button>
      </div>
      <p className="kb-hint">Hover arrows to preview · Arrow keys · Ctrl+Z undo · R reset</p>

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
              {[{ l: 'Time', v: fmt(elapsed) }, { l: 'Moves', v: String(moves) }, { l: 'Par', v: String(puzzle.par) }, { l: 'Streak', v: `🔥 ${streak}` }].map(({ l, v }) => (
                <div className="mstat" key={l}><span className="mstat-l">{l}</span><span className="mstat-v">{v}</span></div>
              ))}
            </div>
            <div className="win-trail">
              {moveLog.map((d, i) => <span key={i} className="trail-arrow" style={{ opacity: 0.5 + i / moveLog.length * 0.5 }}>{DIR_ARROW[d]}</span>)}
            </div>
            <p className="modal-next">Next puzzle in <span className="mono">{nextIn}</span></p>
            <div className="modal-btn-row">
              <button className="modal-btn share-btn" onClick={shareResult}>
                {copied ? '✓ Copied!' : '⬡ Share'}
              </button>
              <button className="modal-btn" onClick={() => setShowWin(false)}>Continue</button>
            </div>
          </div>
        </div>
      )}

      {/* STATS OVERLAY */}
      {showStats && (
        <div className="overlay" onClick={() => setShowStats(false)}>
          <div className="modal stats-modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title" style={{ fontSize: 26, textAlign: 'left', marginBottom: 4 }}>Statistics</h2>
            <p className="modal-sub" style={{ textAlign: 'left', marginBottom: 18 }}>{todayLabel()}</p>

            <div className="stats-streak-row">
              <div className="streak-box">
                <span className="streak-val">{streak}</span>
                <span className="streak-lbl">Current streak</span>
              </div>
              <div className="streak-box">
                <span className="streak-val">{bestStreak}</span>
                <span className="streak-lbl">Best streak</span>
              </div>
            </div>

            <div className="stats-table">
              <div className="stats-thead">
                <span>Size</span><span>Wins</span><span>Best time</span><span>Best moves</span>
              </div>
              {([5, 6, 7] as GridSize[]).map(gs => {
                const s = statsData[gs]
                return (
                  <div key={gs} className={`stats-row-item${gs === size ? ' active' : ''}`}>
                    <span>{gs}×{gs}</span>
                    <span>{s.wins}</span>
                    <span className="mono">{s.bestTimeMs !== null ? fmt(s.bestTimeMs) : '—'}</span>
                    <span>{s.bestMoves !== null ? s.bestMoves : '—'}</span>
                  </div>
                )
              })}
            </div>
            <button className="modal-btn" style={{ marginTop: 20 }} onClick={() => setShowStats(false)}>Close</button>
          </div>
        </div>
      )}

      {/* HELP OVERLAY */}
      {showHelp && (
        <div className="overlay" onClick={() => setShowHelp(false)}>
          <div className="modal help-modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title" style={{ fontSize: 26, textAlign: 'left', marginBottom: 10 }}>How to Play</h2>
            <p className="help-intro">Slide all stones at once. Each numbered stone must reach its matching numbered goal ring.</p>
            <div className="rules">
              {[
                { icon: '👆', t: <><strong>Hover an arrow</strong> to preview where each stone will land before committing</> },
                { icon: '↕↔', t: <>Press an arrow (or keyboard/swipe) to <strong>slide all unlocked stones</strong> that direction at once</> },
                { icon: '🔒', t: <>A stone <strong>locks</strong> instantly when it hits its matching ring — and becomes a permanent wall</> },
                { icon: '💡', t: <><strong>Hint</strong> shows the optimal next move from wherever you are. <strong>Solve</strong> plays the full solution.</> },
              ].map(({ icon, t }, i) => (
                <div className="rule" key={i}><span className="rule-icon">{icon}</span><span className="rule-text">{t}</span></div>
              ))}
            </div>
            <div className="help-keys">
              <span>↑↓←→ or WASD</span><span>·</span><span>Ctrl+Z undo</span><span>·</span><span>R reset</span>
            </div>
            <button className="modal-btn" style={{ marginTop: 20 }} onClick={() => setShowHelp(false)}>Let's go!</button>
          </div>
        </div>
      )}
    </div>
  )
}
