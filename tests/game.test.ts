import { describe, expect, it } from 'vitest'
import { createPuzzle, isSolved, solve } from '../src/puzzle'
import { fresh, play } from '../src/useGame'

const puzzle = createPuzzle(5, new Date(2027, 0, 1))
const way = solve(puzzle.stones, 5)!
const solved = (game: ReturnType<typeof fresh>) => isSolved(game.positions[game.positions.length - 1])

describe('a game', () => {
  it('times a win from the first move', () => {
    const game = way.reduce((now, dir, i) => play(now, { type: 'move', dir, now: 1000 + i * 500 }), fresh(puzzle))
    expect(solved(game)).toBe(true)
    expect(game.ms).toBe((way.length - 1) * 500)
    expect(play(game, { type: 'undo' })).toBe(game)
  })

  it('takes moves back', () => {
    const start = fresh(puzzle)
    const moved = play(start, { type: 'move', dir: way[0], now: 0 })
    expect(play(moved, { type: 'undo' }).positions).toEqual(start.positions)
    expect(play(start, { type: 'undo' })).toBe(start)
  })

  it('hints at the shortest way and remembers it', () => {
    const hinted = play(fresh(puzzle), { type: 'hint' })
    expect(hinted.hint).toBe(way[0])
    expect(play(play(hinted, { type: 'move', dir: way[0], now: 0 }), { type: 'reset' }).hintUsed).toBe(true)
  })

  it('shows a solution without a time', () => {
    let game = play(fresh(puzzle), { type: 'show' })
    while (game.showing) game = play(game, { type: 'step' })
    expect(solved(game)).toBe(true)
    expect(game.shown).toBe(true)
    expect(game.ms).toBeNull()
  })

  it('says when there is no way out', () => {
    const stones = [{ id: 0, row: 0, col: 0, goalRow: 2, goalCol: 2, locked: false }]
    expect(play(fresh({ ...puzzle, stones }), { type: 'hint' }).hint).toBe('stuck')
  })
})
