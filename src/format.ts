import type { Dir, GridSize } from './puzzle'
import { dayKey } from './results'

export const ARROWS: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' }

export function clock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`
}

export const longDay = (day: Date) =>
  day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export const score = (moves: number, par: number) => (moves === par ? 'Par' : `Par +${moves - par}`)

/** The address of one puzzle, so that a friend opens the same one. */
export const link = (day: Date, n: GridSize, page: string) => `${page}?day=${dayKey(day)}&size=${n}`

export const customLink = (code: string, page: string) => `${page}?puzzle=${code}`

export function shareText(
  { day, n, par, path, ms, hint }: { day: Date | null; n: GridSize; par: number; path: Dir[]; ms: number; hint: boolean },
  address: string,
) {
  return [
    `Drift, ${day ? longDay(day) : 'made by hand'}, ${n}×${n}`,
    path.map(dir => ARROWS[dir]).join(''),
    `${path.length} moves (${score(path.length, par)}) in ${clock(ms)}${hint ? ', with a hint' : ''}`,
    address,
  ].join('\n')
}
