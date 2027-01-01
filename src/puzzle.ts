export type Dir = 'up' | 'down' | 'left' | 'right'
export type GridSize = 5 | 6 | 7

export interface Stone {
  id: number
  row: number
  col: number
  goalRow: number
  goalCol: number
  locked: boolean
}

export interface Puzzle {
  n: GridSize
  /** Null for a puzzle that somebody made by hand. */
  day: Date | null
  stones: Stone[]
  /** The fewest moves that solve it. */
  par: number
}

export const SIZES: GridSize[] = [5, 6, 7]
const DIRS: Dir[] = ['up', 'down', 'left', 'right']
const STONES: Record<GridSize, number> = { 5: 3, 6: 4, 7: 5 }
/** The shortest and longest solution that a puzzle may have. */
const PARS: Record<GridSize, [number, number]> = { 5: [2, 5], 6: [3, 6], 7: [4, 7] }

/** Moves all loose stones together. Each one stops at a wall, at a stone or on its own goal. */
export function slide(stones: Stone[], n: number, dir: Dir): Stone[] {
  const next = stones.map(s => ({ ...s }))
  const dr = dir === 'down' ? 1 : dir === 'up' ? -1 : 0
  const dc = dir === 'right' ? 1 : dir === 'left' ? -1 : 0
  // The stones in front move first, so that the ones behind can follow.
  const loose = next.filter(s => !s.locked).sort((a, b) => (b.row - a.row) * dr + (b.col - a.col) * dc)
  for (const stone of loose) {
    for (;;) {
      const row = stone.row + dr, col = stone.col + dc
      if (row < 0 || row >= n || col < 0 || col >= n) break
      if (next.some(s => s.row === row && s.col === col)) break
      stone.row = row
      stone.col = col
      if (row === stone.goalRow && col === stone.goalCol) {
        stone.locked = true
        break
      }
    }
  }
  return next
}

export const isSolved = (stones: Stone[]) => stones.every(s => s.locked)

export const isSame = (a: Stone[], b: Stone[]) => a.every((s, i) => s.row === b[i].row && s.col === b[i].col)

/** The shortest way to the end, or null when there is none within `longest` moves. */
export function solve(start: Stone[], n: number, longest = Infinity): Dir[] | null {
  if (isSolved(start)) return []
  const key = (stones: Stone[]) => stones.map(s => s.row * n + s.col).join()
  const seen = new Set([key(start)])
  const queue: { stones: Stone[]; path: Dir[] }[] = [{ stones: start, path: [] }]
  for (let i = 0; i < queue.length; i++) {
    const { stones, path } = queue[i]
    if (path.length >= longest) break
    for (const dir of DIRS) {
      const next = slide(stones, n, dir)
      const id = key(next)
      if (seen.has(id)) continue
      seen.add(id)
      const longer = [...path, dir]
      if (isSolved(next)) return longer
      queue.push({ stones: next, path: longer })
    }
  }
  return null
}

function random(seed: number) {
  let s = (seed ^ 0xdeadbeef) >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 0x100000000
  }
}

function shuffled(count: number, next: () => number) {
  const list = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** In how many moves of the solution at least one stone locks. */
function goodMoves(stones: Stone[], n: number, solution: Dir[]) {
  let good = 0
  for (const dir of solution) {
    const next = slide(stones, n, dir)
    if (next.filter(s => s.locked).length > stones.filter(s => s.locked).length) good++
    stones = next
  }
  return good
}

/** The same day and size always give the same puzzle, so nobody needs a server. */
export function createPuzzle(n: GridSize, day: Date): Puzzle {
  const date = day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate()
  const seed = date * 23 + n * 53
  const count = STONES[n]
  const [shortest, longest] = PARS[n]
  let best: Puzzle | null = null
  let bestScore = -1
  for (let attempt = 0; attempt < 1000; attempt++) {
    const places = shuffled(n * n, random(seed + attempt * 997))
    const stones = places.slice(0, count).map((place, id) => ({
      id,
      row: Math.floor(place / n),
      col: place % n,
      goalRow: Math.floor(places[count + id] / n),
      goalCol: places[count + id] % n,
      locked: false,
    }))
    const solution = solve(stones, n, longest)
    if (!solution || solution.length < shortest) continue
    const good = goodMoves(stones, n, solution)
    const score = good * 10 + longest - solution.length
    if (score > bestScore) {
      bestScore = score
      best = { n, day, stones, par: solution.length }
    }
    if (attempt >= 30 && good >= Math.ceil(solution.length * 0.6)) break
  }
  if (!best) throw new Error(`No puzzle for ${day.toDateString()}`)
  return best
}
