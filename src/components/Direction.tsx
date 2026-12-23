import { humanize } from '../lib/labels.ts'

const DIRECTIONS: Record<string, [arrow: string, word: string]> = {
  UP: ['M5 .6 9.6 8.4H.4z', 'Up'],
  DOWN: ['M5 8.4.4.6h9.2z', 'Down'],
}

/** Arrow and word, never a colour: green and red belong to the benches. */
export function Direction({ value }: { value: string | null }) {
  if (!value) return null
  const [arrow, word] = DIRECTIONS[value] ?? ['', humanize(value)]
  return (
    <span className="direction">
      {arrow && (
        <svg className="arrow" viewBox="0 0 10 9" aria-hidden="true">
          <path d={arrow} />
        </svg>
      )}
      {word}
    </span>
  )
}
