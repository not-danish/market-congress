import { sentences } from './prose.ts'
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
const dayAndYear = format({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const day = format({ weekday: 'short', day: 'numeric', month: 'short' })
const longDay = format({ weekday: 'long', day: 'numeric', month: 'short' })
const yearOf = format({ year: 'numeric' })
const isoDay = format({ year: 'numeric', month: '2-digit', day: '2-digit' })
/** Noon UTC is the same calendar day in Toronto all year. */
const noon = (date: string) => `${date}T12:00:00Z`
const dayOf = (iso: string, now: Date) => (yearOf(iso) === yearOf(now.toISOString()) ? day(iso) : dayAndYear(iso))

const MODES: Record<string, string> = { PRE: 'before the open', POST: 'after the close', INTRADAY: 'intraday' }

/** "Fri, Dec 18, after the close", with the year when it isn't this one */
export function sessionLabel(session: { id: string; mode?: string; created_at?: string }, now = new Date()): string {
  const [, date, idMode] = /^(\d{4}-\d{2}-\d{2})-([A-Z]+)/.exec(session.id) ?? []
  const mode = session.mode ?? idMode
  const when = date ? noon(date) : session.created_at
  if (!when) return session.id
  return mode ? `${dayOf(when, now)}, ${MODES[mode] ?? humanize(mode).toLowerCase()}` : dayOf(when, now)
}

/** The days a session's predictions are for, or null when that is just today. */
export function targetDays(targets: unknown, now = new Date()): string[] | null {
  const dates = [...new Set(Object.values(fields(targets)).map(text))].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
  if (dates.length === 1 && dates[0] === isoDay(now.toISOString())) return null
  return dates.sort().map((date) => longDay(noon(date)))
}

/** One line per item, so that two versions can be compared: sentences, list items, or name and value pairs. */
function changeLines(field: string, value: unknown): string[] {
  if (typeof value === 'string') return sentences(value)
  if (!Array.isArray(value)) return changeValue(field, value)
  return value.every((item) => text(fields(item).note))
    ? value.map((item) => `${text(fields(item).note)}${text(fields(item).id) && ` [${text(fields(item).id)}]`}`)
    : changeValue(field, value)
}

/** What an amendment took out and put in, leaving out whatever stayed the same. */
export function changed(field: string, before: unknown, after: unknown) {
  const [old, now] = [changeLines(field, before), changeLines(field, after)]
  return { removed: old.filter((line) => !now.includes(line)), added: now.filter((line) => !old.includes(line)) }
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
