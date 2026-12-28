import { humanize } from '../lib/labels.ts'

const DIRECTIONS: Record<string, [arrow: string, word: string]> = {
  UP: ['M5 .6 9.6 8.4H.4z', 'Up'],
  DOWN: ['M5 8.4.4.6h9.2z', 'Down'],
}

/** The arrow alone, for figures whose sign already says which way they went. */
export function Arrow({ value }: { value: string }) {
  const [arrow] = DIRECTIONS[value] ?? []
  return (
    arrow && (
      <svg className="arrow" viewBox="0 0 10 9" aria-hidden="true">
        <path d={arrow} />
      </svg>
    )
  )
}

/** Arrow and word, never a colour: green and red belong to the benches. */
export function Direction({ value }: { value: string | null }) {
  if (!value) return null
  return (
    <span className="direction">
      <Arrow value={value} />
      {DIRECTIONS[value]?.[1] ?? humanize(value)}
    </span>
  )
}
