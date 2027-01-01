import { useCallback, useEffect, useMemo, useReducer } from 'react'
import type { Result } from './results'
import { createPuzzle, isSame, isSolved, slide, solve, type Dir, type GridSize, type Puzzle, type Stone } from './puzzle'

const STEP = 340

interface Game {
  puzzle: Puzzle
  /** Every position so far. The last one is on the board. */
  positions: Stone[][]
  path: Dir[]
  startedAt: number | null
  /** The time of the whole game, once it is solved. */
  ms: number | null
  hint: Dir | 'stuck' | null
  hintUsed: boolean
  /** The moves that the game still plays by itself. */
  showing: Dir[] | null
  /** The game solved it, not the player. */
  shown: boolean
}

type Action =
  | { type: 'open'; puzzle: Puzzle }
  | { type: 'move'; dir: Dir; now: number }
  | { type: 'undo' | 'reset' | 'hint' | 'show' | 'step' | 'stop' }

export const fresh = (puzzle: Puzzle): Game => ({
  puzzle,
  positions: [puzzle.stones],
  path: [],
  startedAt: null,
  ms: null,
  hint: null,
  hintUsed: false,
  showing: null,
  shown: false,
})

const last = <T,>(list: T[]) => list[list.length - 1]

function move(game: Game, dir: Dir, now: number | null): Game {
  const stones = last(game.positions)
  const next = slide(stones, game.puzzle.n, dir)
  if (isSolved(stones) || isSame(stones, next)) return game
  const startedAt = game.startedAt ?? now
  return {
    ...game,
    positions: [...game.positions, next],
    path: [...game.path, dir],
    startedAt,
    ms: isSolved(next) && now !== null && startedAt !== null ? now - startedAt : null,
    hint: null,
  }
}

export function play(game: Game, action: Action): Game {
  const stones = last(game.positions)
  switch (action.type) {
    case 'open':
      return fresh(action.puzzle)
    case 'move':
      return game.showing ? game : move(game, action.dir, action.now)
    case 'undo':
      if (game.showing || isSolved(stones) || !game.path.length) return game
      return { ...game, positions: game.positions.slice(0, -1), path: game.path.slice(0, -1), hint: null }
    case 'reset':
      // The clock and a used hint stay, or starting over would hide them.
      return game.shown || isSolved(stones)
        ? fresh(game.puzzle)
        : { ...fresh(game.puzzle), startedAt: game.startedAt, hintUsed: game.hintUsed }
    case 'hint':
      if (game.showing || isSolved(stones)) return game
      return { ...game, hint: solve(stones, game.puzzle.n)?.[0] ?? 'stuck', hintUsed: true }
    case 'show': {
      if (isSolved(stones)) return game
      const way = solve(stones, game.puzzle.n)
      if (way) return { ...game, showing: way, shown: true, hint: null }
      return { ...fresh(game.puzzle), showing: solve(game.puzzle.stones, game.puzzle.n), shown: true }
    }
    case 'step': {
      if (!game.showing) return game
      const [dir, ...rest] = game.showing
      return { ...move(game, dir, null), showing: rest.length ? rest : null }
    }
    case 'stop':
      return { ...game, showing: null }
  }
}

export function useGame(day: Date, n: GridSize, onWin: (puzzle: Puzzle, result: Result) => void) {
  const puzzle = useMemo(() => createPuzzle(n, day), [n, day])
  const [game, act] = useReducer(play, puzzle, fresh)

  useEffect(() => act({ type: 'open', puzzle }), [puzzle])
  useEffect(() => {
    if (!game.showing) return
    const timer = setTimeout(() => act({ type: 'step' }), STEP)
    return () => clearTimeout(timer)
  }, [game.showing])

  const slideTo = useCallback((dir: Dir) => act({ type: 'move', dir, now: Date.now() }), [])
  const stones = last(game.positions)
  const { ms, hintUsed, path } = game

  useEffect(() => {
    if (ms !== null && !game.shown) onWin(game.puzzle, { moves: path.length, ms, hint: hintUsed })
  }, [ms, hintUsed, path.length, game.shown, game.puzzle, onWin])

  return { ...game, stones, solved: isSolved(stones), act, slideTo }
}
