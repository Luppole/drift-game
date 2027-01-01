import { Dices, Link, Play, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Board } from './Board'
import {
  addStone, codeOf, finish, loadDraft, MOST_STONES, movePiece, pieceAt, removeStone, saveDraft, surprise,
  type Cell, type Draft, type Piece,
} from './custom'
import { customLink } from './format'
import { SIZES, type Puzzle } from './puzzle'

const nameOf = ({ id, part }: Piece) => `${part === 'stone' ? 'stone' : 'ring'} ${id + 1}`

/** Make a puzzle by hand. It says at once whether the puzzle can be solved, and how. */
export function Editor({ start, onPlay }: { start: Draft | null; onPlay: (puzzle: Puzzle) => void }) {
  const [draft, setDraft] = useState(() => start ?? loadDraft())
  const [held, setHeld] = useState<Piece | null>(null)
  const [copied, setCopied] = useState(false)
  const dragged = useRef<Piece | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const puzzle = useMemo(() => finish(draft), [draft])
  const { n, stones } = draft

  useEffect(() => saveDraft(draft), [draft])

  const change = (next: Draft) => {
    setDraft(next)
    setHeld(null)
    setCopied(false)
  }

  const tap = (cell: Cell) => {
    const there = pieceAt(draft, cell)
    if (!held) setHeld(there)
    else if (there?.id === held.id && there.part === held.part) setHeld(null)
    else change(movePiece(draft, held, cell))
  }

  const cellUnder = (event: PointerEvent): Cell | null => {
    const box = grid.current!.getBoundingClientRect()
    const row = Math.floor(((event.clientY - box.top) / box.height) * n)
    const col = Math.floor(((event.clientX - box.left) / box.width) * n)
    return row >= 0 && col >= 0 && row < n && col < n ? { row, col } : null
  }

  // A tap ends on the cell where it began and is left to the buttons.
  const drop = (event: PointerEvent) => {
    const piece = dragged.current
    const cell = cellUnder(event)
    dragged.current = null
    if (!piece || !cell) return
    const there = pieceAt(draft, cell)
    if (there?.id !== piece.id || there.part !== piece.part) change(movePiece(draft, piece, cell))
  }

  const copy = async () => {
    await navigator.clipboard.writeText(customLink(codeOf(draft), location.origin + location.pathname))
    setCopied(true)
  }

  return (
    <>
      <div className="size-row" role="group" aria-label="Size">
        {SIZES.map(size => (
          <button key={size} className="size-btn" aria-pressed={n === size} onClick={() => size !== n && change(surprise(size))}>
            {size}×{size}
          </button>
        ))}
      </div>

      <div
        ref={grid}
        className="grid-wrap editing"
        onPointerDown={event => {
          const cell = cellUnder(event)
          dragged.current = cell && pieceAt(draft, cell)
        }}
        onPointerUp={drop}
        onPointerCancel={() => { dragged.current = null }}
      >
        <Board n={n} stones={stones} />
        <div className="cells" style={{ '--n': n } as CSSProperties}>
          {Array.from({ length: n * n }, (_, i) => {
            const cell = { row: Math.floor(i / n), col: i % n }
            const piece = pieceAt(draft, cell)
            return (
              <button
                key={i}
                aria-label={`Row ${cell.row + 1}, column ${cell.col + 1}${piece ? `, ${nameOf(piece)}` : ''}`}
                aria-pressed={!!held && piece?.id === held.id && piece.part === held.part}
                onClick={() => tap(cell)}
              />
            )
          })}
        </div>
      </div>

      <p className="status" role="status">
        {held ? `Tap where ${nameOf(held)} should go.`
          : puzzle ? `It can be solved in ${puzzle.par} ${puzzle.par === 1 ? 'move' : 'moves'}.`
          : 'This can’t be solved. Move a stone or a ring.'}
      </p>

      <div className="editor-actions">
        <button onClick={() => change(addStone(draft))} disabled={stones.length >= MOST_STONES}><Plus /> Add a stone</button>
        <button
          onClick={() => change(removeStone(draft, held?.id ?? stones.length - 1))}
          disabled={stones.length < 2}
        >
          <Trash2 /> Remove {held ? `stone ${held.id + 1}` : 'the last'}
        </button>
        <button onClick={() => change(surprise(n))}><Dices /> Surprise me</button>
        <button onClick={copy} disabled={!puzzle}><Link /> {copied ? 'Copied' : 'Copy link'}</button>
        <button className="primary" onClick={() => puzzle && onPlay(puzzle)} disabled={!puzzle}><Play /> Play it</button>
      </div>
      <p className="note">Drag the stones and rings, or tap one and then a cell. The link opens this puzzle for anyone.</p>
    </>
  )
}
