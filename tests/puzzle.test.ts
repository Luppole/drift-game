import { describe, expect, it } from 'vitest'
import { createPuzzle, isSolved, SIZES, slide, solve, type Stone } from '../src/puzzle'
import { addDays } from '../src/results'

const stone = (id: number, row: number, col: number, goalRow: number, goalCol: number): Stone =>
  ({ id, row, col, goalRow, goalCol, locked: false })
const places = (stones: Stone[]) => stones.map(s => [s.row, s.col])
const NEW_YEAR = new Date(2027, 0, 1)

describe('sliding', () => {
  it('stops at walls and at other stones', () => {
    const stones = [stone(0, 0, 0, 4, 4), stone(1, 0, 2, 4, 3)]
    expect(places(slide(stones, 5, 'right'))).toEqual([[0, 3], [0, 4]])
    expect(places(slide(stones, 5, 'left'))).toEqual([[0, 0], [0, 1]])
    expect(places(slide(stones, 5, 'down'))).toEqual([[4, 0], [4, 2]])
  })

  it('locks a stone on its goal, also in the middle of the way', () => {
    const [moved] = slide([stone(0, 2, 0, 2, 2)], 5, 'right')
    expect(moved).toMatchObject({ row: 2, col: 2, locked: true })
    expect(slide([moved], 5, 'up')[0]).toMatchObject({ row: 2, col: 2 })
  })

  it('does not change the stones it gets', () => {
    const stones = [stone(0, 0, 0, 4, 4)]
    slide(stones, 5, 'right')
    expect(places(stones)).toEqual([[0, 0]])
  })
})

describe('solving', () => {
  it('finds the shortest way', () => {
    expect(solve([stone(0, 0, 0, 4, 4)], 5)).toHaveLength(2)
    expect(solve([{ ...stone(0, 1, 1, 1, 1), locked: true }], 5)).toEqual([])
  })

  it('says when there is no way', () => {
    // A single stone can only stop in the corners.
    expect(solve([stone(0, 0, 0, 2, 2)], 5)).toBeNull()
  })

  it('keeps to the longest way', () => {
    expect(solve([stone(0, 0, 0, 4, 4)], 5, 1)).toBeNull()
  })
})

describe('puzzles', () => {
  it('are solved in par', () => {
    for (let i = 0; i < 20; i++) {
      for (const n of SIZES) {
        const puzzle = createPuzzle(n, addDays(NEW_YEAR, i))
        const way = solve(puzzle.stones, n)!
        expect(way).toHaveLength(puzzle.par)
        expect(isSolved(way.reduce((stones, dir) => slide(stones, n, dir), puzzle.stones))).toBe(true)
      }
    }
  })

  it('stay the same, so that old days keep their puzzles', () => {
    const { par, stones } = createPuzzle(6, new Date(2026, 7, 21))
    expect({ par, stones: stones.map(s => [s.row, s.col, s.goalRow, s.goalCol]) }).toMatchInlineSnapshot(`
      {
        "par": 4,
        "stones": [
          [
            3,
            2,
            5,
            0,
          ],
          [
            3,
            1,
            1,
            1,
          ],
          [
            1,
            5,
            5,
            1,
          ],
          [
            3,
            4,
            0,
            3,
          ],
        ],
      }
    `)
  })
})
