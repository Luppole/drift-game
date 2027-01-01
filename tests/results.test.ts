import { describe, expect, it } from 'vitest'
import { link, shareText } from '../src/format'
import { addDays, addResult, dayKey, puzzleKey, readDay, sizeStats, streaks, type Results } from '../src/results'

const NOW = new Date(2027, 0, 1)
const win = { moves: 5, ms: 20_000, hint: false }
const solvedOn = (...ago: number[]): Results =>
  Object.fromEntries(ago.map(days => [puzzleKey(addDays(NOW, -days), 6), win]))

describe('days', () => {
  it('reads only days that have a puzzle', () => {
    expect(dayKey(readDay('2026-12-31', NOW)!)).toBe('2026-12-31')
    for (const wrong of [null, '', '2026-8-21', '2026-08-20', '2027-01-02', '2026-02-31', 'x']) {
      expect(readDay(wrong, NOW)).toBeNull()
    }
  })
})

describe('results', () => {
  it('keeps the better one', () => {
    let results = addResult({}, 'a', win)
    results = addResult(results, 'a', { ...win, moves: 6, ms: 1 })
    expect(results.a).toEqual(win)
    results = addResult(results, 'a', { moves: 4, ms: 90_000, hint: false })
    expect(results.a.moves).toBe(4)
    results = addResult(results, 'a', { moves: 3, ms: 1, hint: true })
    expect(results.a.moves).toBe(4)
    expect(addResult(results, 'a', results.a)).toBe(results)
  })

  it('counts days in a row, not wins', () => {
    expect(streaks({}, NOW)).toEqual({ current: 0, best: 0 })
    expect(streaks(solvedOn(0, 1, 2), NOW)).toEqual({ current: 3, best: 3 })
    expect(streaks(solvedOn(1, 2), NOW).current).toBe(2)
    expect(streaks(solvedOn(2, 3, 4), NOW)).toEqual({ current: 0, best: 3 })
    const twice = { ...solvedOn(0), [puzzleKey(NOW, 5)]: win }
    expect(streaks(twice, NOW).current).toBe(1)
  })

  it('takes records only from wins without a hint', () => {
    const results: Results = { 'x/6': win, 'y/6': { moves: 2, ms: 5, hint: true }, 'x/5': win }
    expect(sizeStats(results, 6)).toEqual({ solved: 2, time: 20_000, moves: 5 })
    expect(sizeStats(results, 7)).toEqual({ solved: 0, time: null, moves: null })
  })

  it('can be shared with a link to the same puzzle', () => {
    const text = shareText({ day: NOW, n: 6, par: 2, path: ['up', 'left', 'down'], ms: 65_000, hint: false }, link(NOW, 6, 'https://a.b/'))
    expect(text).toBe('Drift, Jan 1, 2027, 6×6\n↑←↓\n3 moves (Par +1) in 01:05\nhttps://a.b/?day=2027-01-01&size=6')
  })
})
