// The data columns are free-form JSON and every field in them is optional, so
// nothing is read without checking its type first.
export type Fields = Record<string, unknown>

export const fields = (x: unknown): Fields =>
  typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Fields) : {}

export const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])

export const text = (x: unknown): string => {
  if (typeof x === 'string') return x.trim()
  return typeof x === 'number' ? String(x) : ''
}

export const number = (x: unknown): number | null =>
  typeof x === 'number' && Number.isFinite(x) ? x : null

/** A list of strings, whether it was stored as a list or as a single string. */
export const texts = (x: unknown): string[] =>
  (Array.isArray(x) ? x : [x]).map(text).filter(Boolean)

/** [low, high], or null if it isn't a pair of numbers. */
export const range = (x: unknown): [number, number] | null => {
  const [low, high] = list(x).map(number)
  return low != null && high != null ? [low, high] : null
}

/** The URL if it is http(s), otherwise null. */
export function webUrl(x: unknown): string | null {
  try {
    const url = new URL(text(x))
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

export interface HistoryEntry {
  time: string
  status: string
  note: string
}

/** bills.data.status_history: [[time, status, note], ...] */
export const statusHistory = (billData: unknown): HistoryEntry[] =>
  list(fields(billData).status_history)
    .map((entry) => {
      const [time, status, note] = list(entry)
      return { time: text(time), status: text(status), note: text(note) }
    })
    .filter((entry) => entry.status)
