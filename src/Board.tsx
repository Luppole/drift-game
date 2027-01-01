import type { CSSProperties } from 'react'
import type { Puzzle, Stone } from './puzzle'

const COLORS = ['#ff4466', '#4499ff', '#44ee88', '#ffcc44', '#cc44ff']

const at = (row: number, col: number, id: number) =>
  ({ '--row': row, '--col': col, '--color': COLORS[id] }) as CSSProperties

interface Props {
  puzzle: Puzzle
  stones: Stone[]
  /** Where the stones would go with the move under the pointer. */
  preview: Stone[] | null
  solved: boolean
}

export function Board({ puzzle, stones, preview, solved }: Props) {
  const { n } = puzzle
  const label = stones
    .map(s =>
      s.locked
        ? `Stone ${s.id + 1} is locked.`
        : `Stone ${s.id + 1} is in row ${s.row + 1}, column ${s.col + 1}. Its goal is row ${s.goalRow + 1}, column ${s.goalCol + 1}.`,
    )
    .join(' ')

  return (
    <div className="grid" role="img" aria-label={label} style={{ '--n': n } as CSSProperties}>
      <svg className="lines" viewBox={`0 0 ${n} ${n}`}>
        {stones
          .filter(s => !s.locked)
          .map(s => (
            <line key={s.id} x1={s.col + 0.5} y1={s.row + 0.5} x2={s.goalCol + 0.5} y2={s.goalRow + 0.5} stroke={COLORS[s.id]} />
          ))}
      </svg>
      {stones.map(s => (
        <div key={`goal${s.id}`} className={`goal ${s.locked ? 'done' : ''}`} style={at(s.goalRow, s.goalCol, s.id)}>
          {s.id + 1}
        </div>
      ))}
      {preview
        ?.filter((s, i) => s.row !== stones[i].row || s.col !== stones[i].col)
        .map(s => <div key={`ghost${s.id}`} className={`ghost ${s.locked ? 'locks' : ''}`} style={at(s.row, s.col, s.id)} />)}
      {stones.map(s => (
        <div
          key={`stone${s.id}`}
          className={`stone ${s.locked ? 'locked' : ''} ${solved ? 'won' : ''}`}
          style={at(s.row, s.col, s.id)}
        >
          {s.id + 1}
        </div>
      ))}
    </div>
  )
}
