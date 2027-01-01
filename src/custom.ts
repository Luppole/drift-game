import { createPuzzle, solve, SIZES, type GridSize, type Puzzle, type Stone } from './puzzle'

export const MOST_STONES = 5
const DRAFT = 'drift-draft'

/** A puzzle that is being made. It may have no solution yet. */
export interface Draft {
  n: GridSize
  stones: Stone[]
}

/** One thing on the board: a stone or the ring where it belongs. */
export interface Piece {
  id: number
  part: 'stone' | 'goal'
}

export interface Cell {
  row: number
  col: number
}

/** Short enough for an address: the size, and then the row and column of each stone and of its ring. */
export const codeOf = ({ n, stones }: Draft) =>
  [n, ...stones.map(s => `${s.row}${s.col}${s.goalRow}${s.goalCol}`)].join('-')

/** Reads the code of a puzzle. Anything that isn't a proper puzzle gives null. */
export function readCode(code: string | null): Draft | null {
  const [size, ...parts] = (code ?? '').split('-')
  const n = SIZES.find(value => String(value) === size)
  if (!n || !parts.length || parts.length > MOST_STONES) return null
  const stones: Stone[] = []
  const taken = new Set<string>()
  for (const [id, part] of parts.entries()) {
    if (!/^\d{4}$/.test(part)) return null
    const [row, col, goalRow, goalCol] = [...part].map(Number)
    if (Math.max(row, col, goalRow, goalCol) >= n) return null
    taken.add(`${row}${col}`).add(`${goalRow}${goalCol}`)
    stones.push({ id, row, col, goalRow, goalCol, locked: false })
  }
  return taken.size === stones.length * 2 ? { n, stones } : null
}

/** The draft as a puzzle to play, or null when it can't be solved. */
export function finish(draft: Draft): Puzzle | null {
  const way = solve(draft.stones, draft.n)
  return way && { ...draft, day: null, par: way.length }
}

export function pieceAt(draft: Draft, { row, col }: Cell): Piece | null {
  for (const s of draft.stones) {
    if (s.row === row && s.col === col) return { id: s.id, part: 'stone' }
    if (s.goalRow === row && s.goalCol === col) return { id: s.id, part: 'goal' }
  }
  return null
}

/** Puts a piece on another cell. On a taken cell, the two pieces change places. */
export function movePiece(draft: Draft, piece: Piece, to: Cell): Draft {
  const own = draft.stones[piece.id]
  const from = piece.part === 'stone' ? { row: own.row, col: own.col } : { row: own.goalRow, col: own.goalCol }
  const other = pieceAt(draft, to)
  const put = (stones: Stone[], { id, part }: Piece, { row, col }: Cell) =>
    stones.map(s => (s.id !== id ? s : part === 'stone' ? { ...s, row, col } : { ...s, goalRow: row, goalCol: col }))
  const moved = put(draft.stones, piece, to)
  return { ...draft, stones: other ? put(moved, other, from) : moved }
}

/** One more stone and its ring, on two free cells. */
export function addStone(draft: Draft, random = Math.random): Draft {
  if (draft.stones.length >= MOST_STONES) return draft
  const free: Cell[] = []
  for (let row = 0; row < draft.n; row++) {
    for (let col = 0; col < draft.n; col++) if (!pieceAt(draft, { row, col })) free.push({ row, col })
  }
  const take = () => free.splice(Math.floor(random() * free.length), 1)[0]
  const [start, goal] = [take(), take()]
  const stone = { id: draft.stones.length, ...start, goalRow: goal.row, goalCol: goal.col, locked: false }
  return { ...draft, stones: [...draft.stones, stone] }
}

/** Takes a stone away. The ones after it get new numbers. */
export const removeStone = (draft: Draft, id: number): Draft =>
  draft.stones.length < 2
    ? draft
    : { ...draft, stones: draft.stones.filter(s => s.id !== id).map((s, i) => ({ ...s, id: i })) }

/** A ready puzzle from a random day long ago, as a start. */
export function surprise(n: GridSize, random = Math.random): Draft {
  const { stones } = createPuzzle(n, new Date(1900, 0, 1 + Math.floor(random() * 30000)))
  return { n, stones }
}

export function loadDraft(): Draft {
  try {
    return readCode(localStorage.getItem(DRAFT)) ?? surprise(6)
  } catch {
    return surprise(6)
  }
}

export function saveDraft(draft: Draft) {
  try {
    localStorage.setItem(DRAFT, codeOf(draft))
  } catch {
    // Without storage, the draft lasts as long as the page.
  }
}
