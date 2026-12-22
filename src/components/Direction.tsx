import { humanize } from '../lib/labels.ts'

const DIRECTIONS: Record<string, [arrow: string, word: string]> = { UP: ['▲', 'Up'], DOWN: ['▼', 'Down'] }

/** Arrow and word, never a colour: green and red belong to the benches. */
export function Direction({ value }: { value: string | null }) {
  if (!value) return null
  const [arrow, word] = DIRECTIONS[value] ?? ['', humanize(value)]
  return (
    <span className="direction">
      {arrow && <span aria-hidden="true">{arrow} </span>}
      {word}
    </span>
  )
}
