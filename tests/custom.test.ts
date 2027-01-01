import { describe, expect, it } from 'vitest'
import { addStone, codeOf, finish, MOST_STONES, movePiece, pieceAt, readCode, removeStone, surprise } from '../src/custom'
import { createPuzzle, SIZES } from '../src/puzzle'

const draft = readCode('5-0044-1223')!

describe('the code of a puzzle', () => {
  it('gives the same puzzle back', () => {
    for (const n of SIZES) {
      const { stones } = createPuzzle(n, new Date(2026, 9, 1))
      expect(readCode(codeOf({ n, stones }))).toEqual({ n, stones })
    }
  })

  it('is refused when it makes no sense', () => {
    for (const code of [
      null, '', '5', '4-0011', '5-0055', '5-001', '5-00aa', '5-0000', '5-0011-0022', '5-0011-',
      '7-0001-0203-0405-1011-1213-1415',
    ]) expect(readCode(code), String(code)).toBeNull()
  })
})

describe('making a puzzle', () => {
  it('finds par, or says that there is no way', () => {
    expect(finish(readCode('5-0044')!)).toMatchObject({ par: 2, day: null })
    expect(finish(readCode('5-0022')!)).toBeNull()
  })

  it('moves a stone or its ring', () => {
    expect(codeOf(movePiece(draft, { id: 0, part: 'stone' }, { row: 3, col: 1 }))).toBe('5-3144-1223')
    expect(codeOf(movePiece(draft, { id: 1, part: 'goal' }, { row: 3, col: 1 }))).toBe('5-0044-1231')
  })

  it('lets two pieces change places', () => {
    expect(codeOf(movePiece(draft, { id: 0, part: 'stone' }, { row: 2, col: 3 }))).toBe('5-2344-1200')
    expect(codeOf(movePiece(draft, { id: 0, part: 'stone' }, { row: 4, col: 4 }))).toBe('5-4400-1223')
  })

  it('adds stones on free cells, up to five', () => {
    let next = draft
    for (let i = 0; i < 9; i++) next = addStone(next)
    expect(next.stones).toHaveLength(MOST_STONES)
    expect(readCode(codeOf(next))).toEqual(next)
  })

  it('removes a stone and numbers the others again', () => {
    const one = removeStone(draft, 0)
    expect(codeOf(one)).toBe('5-1223')
    expect(pieceAt(one, { row: 1, col: 2 })).toEqual({ id: 0, part: 'stone' })
    expect(removeStone(one, 0)).toBe(one)
  })

  it('surprises with a puzzle that can be solved', () => {
    for (const n of SIZES) expect(finish(surprise(n))).not.toBeNull()
  })
})
