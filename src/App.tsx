import { CalendarDays, ChartNoAxesColumn, CircleHelp, Lightbulb, Moon, Play, RotateCcw, Square, Sun, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react'
import { Board } from './Board'
import { Calendar } from './Calendar'
import { Dialog } from './Dialog'
import { ARROWS, clock, longDay, score, shareText } from './format'
import { slide, SIZES, type Dir, type GridSize, type Puzzle } from './puzzle'
import {
  addDays, addResult, dayKey, loadResults, puzzleKey, readDay, saveResults, sizeStats, solvedSizes, streaks, today, type Result,
} from './results'
import { useGame } from './useGame'

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right',
}

const address = new URLSearchParams(location.search)
const firstSize = Number(address.get('size')) as GridSize

type Open = 'won' | 'stats' | 'help' | 'calendar' | null

export default function App() {
  const [day, setDay] = useState(() => readDay(address.get('day')) ?? today())
  const [size, setSize] = useState<GridSize>(SIZES.includes(firstSize) ? firstSize : 6)
  const [results, setResults] = useState(loadResults)
  const [open, setOpen] = useState<Open>(null)
  const [preview, setPreview] = useState<Dir | null>(null)
  const [theme, setTheme] = useState(() => localStorage.getItem('drift-theme') ?? 'dark')
  const [copied, setCopied] = useState(false)
  const [now, setNow] = useState(Date.now)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onWin = useCallback((puzzle: Puzzle, result: Result) => {
    setResults(all => addResult(all, puzzleKey(puzzle.day, puzzle.n), result))
  }, [])
  const game = useGame(day, size, onWin)
  const { puzzle, stones, path, solved, shown, showing, hint, hintUsed, ms, act, slideTo } = game

  const isToday = dayKey(day) === dayKey(today())
  const streak = streaks(results)
  const locked = stones.filter(s => s.locked).length
  const time = ms ?? (game.startedAt && !shown ? Math.max(0, now - game.startedAt) : 0)
  const old = results[puzzleKey(day, size)]

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('drift-theme', theme)
  }, [theme])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!solved || shown || ms === null) return
    const timer = setTimeout(() => setOpen('won'), 700)
    return () => clearTimeout(timer)
  }, [solved, shown, ms])

  // A page that stays open overnight moves on to the new puzzle, unless a game has begun.
  const untouched = !path.length
  useEffect(() => {
    const wake = () => {
      if (!document.hidden && untouched && !location.search) setDay(old => (dayKey(old) === dayKey(today()) ? old : today()))
    }
    document.addEventListener('visibilitychange', wake)
    return () => document.removeEventListener('visibilitychange', wake)
  }, [untouched])

  useEffect(() => saveResults(results), [results])

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (open) return
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
      if (event.ctrlKey || event.metaKey) {
        if (key !== 'z') return
        act({ type: 'undo' })
      } else if (KEYS[key]) slideTo(KEYS[key])
      else if (key === 'r') act({ type: 'reset' })
      else if (key === 'h') act({ type: 'hint' })
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [open, act, slideTo])

  const choose = (nextDay: Date, nextSize: GridSize) => {
    setDay(nextDay)
    setSize(nextSize)
    setOpen(null)
    setCopied(false)
    // Today's puzzle keeps the short address, so that a bookmark opens a new one tomorrow.
    const plain = dayKey(nextDay) === dayKey(today())
    history.replaceState(null, '', plain ? location.pathname : `?day=${dayKey(nextDay)}&size=${nextSize}`)
  }

  const share = async () => {
    const text = shareText(
      { day, n: size, par: puzzle.par, path, ms: time, hint: hintUsed }, location.origin + location.pathname,
    )
    await navigator.clipboard.writeText(text)
    setCopied(true)
  }

  const swipe = (event: TouchEvent) => {
    if (!touch.current) return
    const x = event.changedTouches[0].clientX - touch.current.x
    const y = event.changedTouches[0].clientY - touch.current.y
    touch.current = null
    if (Math.max(Math.abs(x), Math.abs(y)) < 20) return
    if (Math.abs(x) >= Math.abs(y)) slideTo(x > 0 ? 'right' : 'left')
    else slideTo(y > 0 ? 'down' : 'up')
  }

  const arrow = (dir: Dir) => (
    <button
      className={`dpad-btn ${dir} ${hint === dir ? 'hint' : ''}`}
      aria-label={dir}
      disabled={!!showing || solved}
      onClick={() => slideTo(dir)}
      onPointerEnter={event => event.pointerType === 'mouse' && setPreview(dir)}
      onPointerLeave={() => setPreview(null)}
    >
      {ARROWS[dir]}
    </button>
  )

  const nextSize = SIZES.find(n => !results[puzzleKey(day, n)])
  const status = shown && solved ? 'This is one of the shortest ways.'
    : hint === 'stuck' ? 'There is no way out from here. Undo a move.'
    : hint ? `Slide ${hint}.`
    : old && !path.length ? `You solved this in ${old.moves} moves.`
    : `${locked} of ${stones.length} locked`

  return (
    <div className="app">
      <header className="hdr">
        <div>
          <h1>Drift</h1>
          <p>{isToday ? `Today, ${longDay(day)}` : longDay(day)}</p>
        </div>
        <button className="icon-btn" aria-label="Choose a day" title="Choose a day" onClick={() => setOpen('calendar')}>
          <CalendarDays />
        </button>
        <button className="icon-btn" aria-label="Statistics" title="Statistics" onClick={() => setOpen('stats')}>
          <ChartNoAxesColumn />
        </button>
        <button
          className="icon-btn"
          aria-label={theme === 'dark' ? 'Light colors' : 'Dark colors'}
          title={theme === 'dark' ? 'Light colors' : 'Dark colors'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
        <button className="icon-btn" aria-label="How to play" title="How to play" onClick={() => setOpen('help')}>
          <CircleHelp />
        </button>
      </header>

      <main>
        <div className="size-row" role="group" aria-label="Size">
          {SIZES.map(n => (
            <button key={n} className="size-btn" aria-pressed={size === n} onClick={() => choose(day, n)}>
              {n}×{n}
              {results[puzzleKey(day, n)] && <span role="img" aria-label="solved" className="tick" />}
            </button>
          ))}
        </div>

        <dl className="stats-row">
          <div><dt>Time</dt><dd>{clock(time)}</dd></div>
          <div><dt>Moves</dt><dd>{path.length}</dd></div>
          <div><dt>Par</dt><dd>{puzzle.par}</dd></div>
          <div><dt>Streak</dt><dd>{streak.current}</dd></div>
        </dl>

        <div
          className="grid-wrap"
          onTouchStart={event => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY } }}
          onTouchEnd={swipe}
        >
          <Board
            key={puzzleKey(puzzle.day, puzzle.n)}
            puzzle={puzzle}
            stones={stones}
            preview={preview && !showing && !solved ? slide(stones, puzzle.n, preview) : null}
            solved={solved}
          />
        </div>
        <p className="status" role="status">{status}</p>

        <div className="controls">
          <div className="dpad">{arrow('up')}{arrow('left')}{arrow('down')}{arrow('right')}</div>
          <div className="actions">
            <button onClick={() => act({ type: 'undo' })} disabled={!path.length || solved || !!showing}><Undo2 /> Undo</button>
            <button onClick={() => act({ type: 'reset' })} disabled={!path.length}><RotateCcw /> Start over</button>
            <button onClick={() => act({ type: 'hint' })} disabled={solved || !!showing}><Lightbulb /> Hint</button>
            {showing
              ? <button onClick={() => act({ type: 'stop' })}><Square /> Stop</button>
              : <button onClick={() => act({ type: 'show' })} disabled={solved}><Play /> Show solution</button>}
          </div>
        </div>
      </main>

      {open === 'won' && (
        <Dialog title="All locked in" onClose={() => setOpen(null)}>
          <p className="score">{score(path.length, puzzle.par)}</p>
          <p>
            {path.length} moves in {clock(time)}{hintUsed && ', with a hint'}. {path.length === puzzle.par
              ? 'It can’t be done in fewer.' : `It can be done in ${puzzle.par}.`}
          </p>
          <p className="trail">{path.map(dir => ARROWS[dir]).join(' ')}</p>
          <div className="buttons">
            <button onClick={share}>{copied ? 'Copied' : 'Copy result'}</button>
            {nextSize ? (
              <button className="primary" onClick={() => choose(day, nextSize)}>Play {nextSize}×{nextSize}</button>
            ) : solvedSizes(results, addDays(day, -1)).length < 3 && readDay(dayKey(addDays(day, -1))) ? (
              <button className="primary" onClick={() => choose(addDays(day, -1), 5)}>Play the day before</button>
            ) : (
              <button className="primary" onClick={() => setOpen('calendar')}>Choose a day</button>
            )}
          </div>
        </Dialog>
      )}

      {open === 'calendar' && (
        <Calendar day={day} results={results} onClose={() => setOpen(null)} onChoose={date => choose(date, size)} />
      )}

      {open === 'stats' && (
        <Dialog title="Statistics" onClose={() => setOpen(null)}>
          <p>Days in a row: <b>{streak.current}</b>. Your longest: <b>{streak.best}</b>.</p>
          <table>
            <thead><tr><th>Size</th><th>Solved</th><th>Best time</th><th>Fewest moves</th></tr></thead>
            <tbody>
              {SIZES.map(n => {
                const own = sizeStats(results, n)
                return (
                  <tr key={n}>
                    <th>{n}×{n}</th>
                    <td>{own.solved}</td>
                    <td>{own.time === null ? '–' : clock(own.time)}</td>
                    <td>{own.moves ?? '–'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="note">A win with a hint counts, but sets no record. Shown solutions don’t count.</p>
        </Dialog>
      )}

      {open === 'help' && (
        <Dialog title="How to play" onClose={() => setOpen(null)}>
          <ul className="rules">
            <li>Choose a direction, and all loose stones slide that way together.</li>
            <li>A stone stops at a wall, at another stone, or on the ring with its own number.</li>
            <li>On its ring it locks, and stands in the way of the others.</li>
            <li>Lock every stone. Par is the smallest number of moves.</li>
          </ul>
          <p>Swipe, use the arrow keys or WASD, or press the arrows. Point at an arrow to see where the stones would stop.</p>
          <p className="note">Ctrl+Z takes a move back, R starts over and H gives a hint. Everybody gets the same three puzzles each day.</p>
        </Dialog>
      )}
    </div>
  )
}
