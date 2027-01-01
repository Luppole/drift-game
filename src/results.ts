import { SIZES, type GridSize } from './puzzle'

/** The best result on one puzzle. */
export interface Result {
  moves: number
  ms: number
  /** With a hint, a win counts but sets no record. */
  hint: boolean
}

export type Results = Record<string, Result>

const KEY = 'drift-results'
/** The day of the first puzzle. */
export const FIRST_DAY = new Date(2026, 7, 21)

export const today = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export const addDays = (day: Date, count: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + count)

const two = (value: number) => String(value).padStart(2, '0')

export const dayKey = (day: Date) => `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`

/** Reads a day such as 2026-08-21. Days without a puzzle give null. */
export function readDay(text: string | null, now = today()): Date | null {
  const parts = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text ?? '')
  if (!parts) return null
  const day = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))
  return dayKey(day) === text && day >= FIRST_DAY && day <= now ? day : null
}

export const puzzleKey = (day: Date, n: GridSize) => `${dayKey(day)}/${n}`

export function loadResults(): Results {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Results
  } catch {
    return {}
  }
}

export function saveResults(results: Results) {
  try {
    localStorage.setItem(KEY, JSON.stringify(results))
  } catch {
    // Private windows can refuse. The game goes on without saving.
  }
}

/** Keeps the better one of two results: first without a hint, then fewer moves, then less time. */
export function addResult(results: Results, key: string, now: Result): Results {
  const old = results[key]
  const rank = (r: Result) => [Number(r.hint), r.moves, r.ms]
  if (old) {
    const [a, b] = [rank(old), rank(now)]
    const first = a.findIndex((value, i) => value !== b[i])
    if (first < 0 || a[first] < b[first]) return results
  }
  return { ...results, [key]: now }
}

export const solvedSizes = (results: Results, day: Date) => SIZES.filter(n => results[puzzleKey(day, n)])

/** Days in a row with a solved puzzle. Today only counts once it is solved, but doesn't end the streak. */
export function streaks(results: Results, now = today()) {
  const days = new Set(Object.keys(results).map(key => key.split('/')[0]))
  let current = 0
  for (let day = days.has(dayKey(now)) ? now : addDays(now, -1); days.has(dayKey(day)); day = addDays(day, -1)) current++
  let best = 0
  let run = 0
  for (let day = FIRST_DAY; day <= now; day = addDays(day, 1)) {
    run = days.has(dayKey(day)) ? run + 1 : 0
    best = Math.max(best, run)
  }
  return { current, best }
}

export function sizeStats(results: Results, n: GridSize) {
  const all = Object.entries(results).filter(([key]) => key.endsWith(`/${n}`)).map(([, result]) => result)
  const own = all.filter(r => !r.hint)
  const least = (values: number[]) => (values.length ? Math.min(...values) : null)
  return { solved: all.length, time: least(own.map(r => r.ms)), moves: least(own.map(r => r.moves)) }
}
