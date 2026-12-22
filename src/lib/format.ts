import { humanize } from './labels.ts'
import { fields, list, number, range, text } from './parse.ts'

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`

export const percentMove = (value: number | null) => (value == null ? 'Not given' : signed(value))

export const moveRange = (value: [number, number] | null) =>
  value ? `${signed(value[0])} to ${signed(value[1])}` : 'Not given'

export const probability = (value: number | null) =>
  value == null ? 'Not given' : `${Number((value * 100).toFixed(1))}%`

export const conviction = (value: number | null) =>
  value == null ? 'Not given' : `${Number(value.toFixed(1))}/100`

const TORONTO = 'America/Toronto'
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: TORONTO, ...options })
  return (iso: string) => {
    const date = new Date(iso)
    return Number.isNaN(date.getTime()) ? iso : formatter.format(date)
  }
}
export const clock = format({ hour: 'numeric', minute: '2-digit', second: '2-digit' })
const dayOf = format({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

const MODES: Record<string, string> = { PRE: 'before the open', POST: 'after the close', INTRADAY: 'intraday' }

/** "Fri, Dec 18, 2026, after the close" */
export function sessionLabel(session: { id: string; mode?: string; created_at?: string }): string {
  const [, day, idMode] = /^(\d{4}-\d{2}-\d{2})-([A-Z]+)/.exec(session.id) ?? []
  const mode = session.mode ?? idMode
  // Noon UTC is the same calendar day in Toronto all year.
  const when = day ? `${day}T12:00:00Z` : session.created_at
  if (!when) return session.id
  return mode ? `${dayOf(when)}, ${MODES[mode] ?? humanize(mode).toLowerCase()}` : dayOf(when)
}

/** A before or after value from bills.data.history[].changes, as lines of text. */
export function changeValue(field: string, value: unknown): string[] {
  if (value === null || value === undefined || value === '') return []
  if (field.includes('p_direction') && number(value) != null) return [probability(number(value))]
  if (field.includes('base_move_pct') || field.includes('range_pct')) {
    if (number(value) != null) return [percentMove(number(value))]
    const pair = range(value)
    if (pair) return [moveRange(pair)]
    const [move, spread] = list(value)
    if (number(move) != null) {
      const between = range(spread)
      return [percentMove(number(move)) + (between ? ` (${moveRange(between)})` : '')]
    }
  }
  if (typeof value === 'boolean') return [value ? 'Yes' : 'No']
  if (Array.isArray(value)) return value.flatMap((item) => changeValue('', item))
  if (typeof value === 'object')
    return Object.entries(fields(value)).map(([key, item]) => `${humanize(key)}: ${changeValue('', item).join(', ')}`)
  return [text(value)].filter(Boolean)
}
