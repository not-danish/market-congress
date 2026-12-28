import { sentences } from './prose.ts'
import { humanize, metricLabel } from './labels.ts'
import { fields, list, number, range, text } from './parse.ts'

const signed = (value: number) => {
  const shown = Number(value.toFixed(1)) || 0
  return `${shown > 0 ? '+' : shown < 0 ? '−' : ''}${Math.abs(shown).toFixed(1)}%`
}

export const percentMove = (value: number | null) => (value == null ? 'Not given' : signed(value))

const moveRange = (value: [number, number] | null) =>
  value ? `${signed(value[0])} to ${signed(value[1])}` : 'Not given'

export const probability = (value: number | null) =>
  value == null ? 'Not given' : `${Number((value * 100).toFixed(1))}%`

export const conviction = (value: number | null) =>
  value == null ? 'Not given' : `${Number(value.toFixed(1))}/100`

const amount = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const SYMBOLS: Record<string, string> = { USD: '$', CAD: 'C$' }
const symbol = (currency: string) => SYMBOLS[currency] ?? `${currency} `

/** What is left of a figure once it is shown with two decimals, so that −0.004 is nothing and not "−0.00". */
export const settled = (value: number) => Number(value.toFixed(2)) || 0

/** "C$133.00", "−$12.50" */
export const money = (value: number, currency: string) =>
  `${settled(value) < 0 ? '−' : ''}${symbol(currency)}${amount.format(Math.abs(value))}`
/** "$100,000", for sums where the cents would only be noise */
export const roundMoney = (value: number, currency: string) =>
  `${Math.round(value) < 0 ? '−' : ''}${symbol(currency)}${whole.format(Math.abs(value))}`
/** "+$2,730" */
export const roundMove = (value: number, currency: string) => `${Math.round(value) > 0 ? '+' : ''}${roundMoney(value, currency)}`

/** "+2.73%". The portfolio's figures have two decimals, because an early lead can be that small. */
export const gain = (value: number | null) => {
  if (value == null) return 'Not known'
  const shown = settled(value)
  return `${shown > 0 ? '+' : shown < 0 ? '−' : ''}${amount.format(Math.abs(shown))}%`
}
/** "37.6%", for a share of the whole. In a column 10 is "10.0%", so that the figures line up. */
export const share = (value: number, column = false) => `${column ? value.toFixed(1) : Number(value.toFixed(1))}%`

// "Merck & Co., Inc." has two, so this is taken off until nothing changes.
const LEGAL_ENDING =
  /,?\s+(?:(?:&|and)\s+Co(?:mpany|\.)?|Inc(?:orporated)?\.?|Corp(?:oration)?\.?|Co(?:mpany|\.)|(?:Limited|Ltd\.?)(?:\s+Partnership)?|L\.?L?\.?[PC]\.?|PLC|plc|N\.?V\.?|S\.?A\.?|AG|SE)$/
/** "Gilead Sciences, Inc." gives "Gilead Sciences". */
export function companyName(name: string): string {
  const short = name.trim().replace(/^The (?=.+ Company$)/, '').replace(LEGAL_ENDING, '')
  return short === name ? name : companyName(short)
}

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

const weekday = format({ weekday: 'long' })
const monthDay = format({ month: 'short', day: 'numeric' })
// Plain YYYY-MM-DD dates, read at noon so that they stay on their own day. Around New Year half of the
// portfolio's dates are in another year, so the year is there only when the day alone could mislead.
const HALF_YEAR = 182 * 86_400_000
const withYear = (words: string, date: string, now: Date) =>
  Math.abs(Date.parse(noon(date)) - now.getTime()) > HALF_YEAR ? `${words}, ${date.slice(0, 4)}` : words
/** "Mon, Dec 28", with the year when it is more than six months away */
export const dayName = (date: string, now = new Date()) => withYear(day(noon(date)), date, now)
/** "Monday, Dec 28" */
export const longDayName = (date: string, now = new Date()) => withYear(longDay(noon(date)), date, now)
/** "Dec 28" */
export const shortDay = (date: string, now = new Date()) => withYear(monthDay(noon(date)), date, now)
/** "Friday" */
export const weekdayOf = (date: string) => weekday(noon(date))
/** "Thursday’s close, Dec 24" */
export const closeOf = (date: string, now = new Date()) =>
  withYear(`${weekdayOf(date)}’s close, ${monthDay(noon(date))}`, date, now)
/** Today in Toronto, as YYYY-MM-DD */
export const today = (now = new Date()) => isoDay(now.toISOString())

const MODES: Record<string, string> = { PRE: 'before the open', POST: 'after the close', INTRADAY: 'intraday' }

/** "Fri, Dec 18, after the close", with the year when it isn't this one */
export function sessionLabel(session: { id: string; mode?: string; created_at?: string }, now = new Date()): string {
  const [, date, idMode] = /^(\d{4}-\d{2}-\d{2})-([A-Z]+)/.exec(session.id) ?? []
  const mode = session.mode ?? idMode
  const when = date ? noon(date) : session.created_at
  if (!when) return session.id
  return mode ? `${dayOf(when, now)}, ${MODES[mode] ?? humanize(mode).toLowerCase()}` : dayOf(when, now)
}

/**
 * When a prediction runs: "From the open on Mon, Dec 28 to the close on Mon, Jan 11". One for a single
 * day has no dates of its own, so it gives what it is measured between: "Open to close".
 */
export function runs(claim: unknown, now = new Date()): string {
  const { metric, entry_date, exit_date } = fields(claim)
  const [measure, entry, exit] = [metric, entry_date, exit_date].map(text)
  if (entry && exit) return `From the ${measure.startsWith('quote') ? 'quote' : 'open'} on ${dayName(entry, now)} to the close on ${dayName(exit, now)}`
  return measure && humanize(metricLabel(measure))
}

/** The days a session's predictions are for, or null when that is just today. */
export function targetDays(targets: unknown, now = new Date()): string[] | null {
  const dates = [...new Set(Object.values(fields(targets)).map(text))].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
  if (dates.length === 1 && dates[0] === isoDay(now.toISOString())) return null
  return dates.sort().map((date) => longDay(noon(date)))
}

/** One line per item, so that two versions can be compared: sentences, list items, or name and value pairs. */
function changeLines(field: string, value: unknown, currency?: string): string[] {
  if (typeof value === 'string') return sentences(value)
  if (!Array.isArray(value)) return changeValue(field, value, currency)
  return value.every((item) => text(fields(item).note))
    ? value.map((item) => `${text(fields(item).note)}${text(fields(item).id) && ` [${text(fields(item).id)}]`}`)
    : changeValue(field, value)
}

/** What an amendment took out and put in, leaving out whatever stayed the same. */
export function changed(field: string, before: unknown, after: unknown, currency?: string) {
  const [old, now] = [changeLines(field, before, currency), changeLines(field, after, currency)]
  return { removed: old.filter((line) => !now.includes(line)), added: now.filter((line) => !old.includes(line)) }
}

/** A before or after value from bills.data.history[].changes, as lines of text. */
export function changeValue(field: string, value: unknown, currency?: string): string[] {
  if (value === null || value === undefined || value === '') return []
  if (field.startsWith('prices.') && number(value) != null && currency) return [money(number(value)!, currency)]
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
