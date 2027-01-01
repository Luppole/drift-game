import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Dialog } from './Dialog'
import { SIZES } from './puzzle'
import { dayKey, FIRST_DAY, puzzleKey, today, type Results } from './results'

interface Props {
  day: Date
  results: Results
  onChoose: (day: Date) => void
  onClose: () => void
}

/** All days with a puzzle. The three dots are the three sizes. */
export function Calendar({ day, results, onChoose, onClose }: Props) {
  const [month, setMonth] = useState(new Date(day.getFullYear(), day.getMonth(), 1))
  const now = today()
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const go = (step: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1))

  return (
    <Dialog title="Choose a day" onClose={onClose}>
      <div className="month">
        <button className="icon-btn" aria-label="Previous month" disabled={month <= FIRST_DAY} onClick={() => go(-1)}>
          <ChevronLeft />
        </button>
        <b aria-live="polite">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>
        <button
          className="icon-btn"
          aria-label="Next month"
          disabled={month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth()}
          onClick={() => go(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="days">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((name, i) => (
          <span key={i} aria-hidden>
            {name}
          </span>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = new Date(month.getFullYear(), month.getMonth(), i + 1)
          const solved = SIZES.filter(n => results[puzzleKey(date, n)])
          const name = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
          return (
            <button
              key={i}
              style={i === 0 ? { gridColumnStart: date.getDay() + 1 } : undefined}
              disabled={date < FIRST_DAY || date > now}
              aria-current={dayKey(date) === dayKey(day) ? 'date' : undefined}
              aria-label={`${name}, ${solved.length} of 3 solved`}
              onClick={() => onChoose(date)}
            >
              {i + 1}
              <span className="dots">
                {SIZES.map(n => (
                  <i key={n} className={solved.includes(n) ? 'on' : ''} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <p className="note">The dots are the 5×5, 6×6 and 7×7 puzzles that you solved.</p>
    </Dialog>
  )
}
