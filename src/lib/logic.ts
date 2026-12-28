import { fields, number, text, type HistoryEntry } from './parse.ts'
import type { Bill, SessionSummary, Vote } from './types.ts'
import { VOTE_ORDER } from './labels.ts'

export type Chamber = 'House' | 'Senate'

export const CHAMBERS: Record<Chamber, { seats: number; pass: number; override: number }> = {
  House: { seats: 11, pass: 6, override: 8 },
  Senate: { seats: 5, pass: 3, override: 4 },
}

/** Both chambers, the President and the Chief Justice. */
export const MEMBERS = CHAMBERS.House.seats + CHAMBERS.Senate.seats + 2

/** The vote as counted: a voided YEA is its own thing, not a YEA. */
export const voteKey = (vote: Vote) =>
  vote.vote === 'YEA' && fields(vote.data).voided === true ? 'YEA_VOIDED' : vote.vote

export interface VoteReason {
  kind: 'reason' | 'theory' | 'none'
  words: string
  /** How likely the senator thinks their alternate theory is. */
  chance: number | null
}

/** Why a member voted that way. A Senate review files an alternate theory in place of a reason. */
export function reasonOf(vote: Vote): VoteReason {
  const reason = text(vote.reason)
  if (reason) return { kind: 'reason', words: reason, chance: null }
  const theory = fields(fields(vote.data).alternate_theory)
  const words = text(theory.text)
  return words ? { kind: 'theory', words, chance: number(theory.probability) } : { kind: 'none', words: '', chance: null }
}

export interface Tally {
  chamber: Chamber
  counts: [key: string, count: number][]
  /** Set for rounds with a threshold. */
  needed?: { key: 'YEA' | 'OVERRIDE'; count: number; of: number; needs: number; reached: boolean }
}

const PASSING = ['HOUSE_FLOOR', 'HOUSE_CONCUR', 'COUNTER', 'CONFERENCE', 'SENATE_FINAL', 'VETO_AMEND']
const OVERRIDES = ['VETO_RESPONSE_1', 'VETO_RESPONSE_2']

/** Counts one chamber's votes in one round, or null if it cast none. */
export function tally(
  round: string,
  chamber: Chamber,
  roundVotes: Vote[],
  chamberOf: (memberId: string) => string | undefined,
): Tally | null {
  const counts = new Map<string, number>()
  for (const vote of roundVotes) {
    if (chamberOf(vote.member_id) !== chamber) continue
    const key = voteKey(vote)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  if (!counts.size) return null

  const place = (key: string) => (VOTE_ORDER.includes(key) ? VOTE_ORDER.indexOf(key) : VOTE_ORDER.length)
  const result: Tally = {
    chamber,
    counts: [...counts].sort((a, b) => place(a[0]) - place(b[0])),
  }
  const rule = CHAMBERS[chamber]
  const key = PASSING.includes(round) ? 'YEA' : OVERRIDES.includes(round) ? 'OVERRIDE' : null
  if (key) {
    const count = counts.get(key) ?? 0
    const needs = key === 'YEA' ? rule.pass : rule.override
    result.needed = { key, count, of: rule.seats, needs, reached: count >= needs }
  }
  return result
}

/** "8–3": YEAs that count, against every other seat, the way the clerk records it. */
export function score(result: Tally | null): string | null {
  if (result?.needed?.key !== 'YEA') return null
  return `${result.needed.count}–${result.needed.of - result.needed.count}`
}

export interface Gauge {
  of: number
  /** Whether a vote, by its key, is one the score counts. */
  counts: (key: string) => boolean
  /** The line on the chamber: how many votes it takes, and to do what. */
  line?: { needs: number; to: 'pass' | 'amend' | 'override' }
}

/** What a chamber's score counts in a round. */
export function gauge({ chamber, counts, needed }: Tally, outcome?: string): Gauge {
  if (!needed) {
    // Advice or a ranking, not a passing vote: count the first stance.
    return { of: counts.reduce((sum, [, count]) => sum + count, 0), counts: (key) => key === counts[0][0] }
  }
  const { of, needs } = needed
  if (needed.key === 'YEA') return { of, counts: (key) => key === 'YEA', line: { needs, to: 'pass' } }
  // After a veto, a majority to override or amend keeps the bill alive.
  if (outcome === 'AMEND_PATH') {
    const alive = (key: string) => key === 'OVERRIDE' || key === 'AMEND'
    return { of, counts: alive, line: { needs: CHAMBERS[chamber].pass, to: 'amend' } }
  }
  return { of, counts: (key) => key === 'OVERRIDE', line: { needs, to: 'override' } }
}

// The status that records each round's outcome. ENROLLED is shared by three
// rounds, so its note has to name the right one.
const OUTCOMES: Record<string, (entry: HistoryEntry) => boolean> = {
  HOUSE_FLOOR: ({ status }) => status === 'PASSED_HOUSE' || status === 'FAILED_HOUSE',
  SENATE_REVIEW: () => false,
  HOUSE_CONCUR: ({ status }) => status === 'CONCURRED' || status === 'NOT_CONCURRED',
  COUNTER: ({ status, note }) => status === 'TO_CONFERENCE' || (status === 'ENROLLED' && /counter/i.test(note)),
  CONFERENCE: ({ status, note }) =>
    status === 'DIED_CONFERENCE' || (status === 'ENROLLED' && /conference/i.test(note)),
  SENATE_FINAL: ({ status, note }) => status === 'DIED_SENATE' || (status === 'ENROLLED' && /senate/i.test(note)),
  PRESIDENT_1: ({ status }) => status === 'VETOED' || status === 'ENACTED',
  VETO_RESPONSE_1: ({ status }) => ['OVERRIDDEN', 'AMEND_PATH', 'SUSTAINED'].includes(status),
  VETO_AMEND: ({ status }) => status === 'REPASSED' || status === 'DIED_VETO_AMEND',
  PRESIDENT_2: ({ status }) => status === 'VETOED_2' || status === 'ENACTED',
  VETO_RESPONSE_2: ({ status }) => status === 'OVERRIDDEN' || status === 'SUSTAINED',
  JUDGE: ({ status }) => ['UPHELD', 'UPHELD_RESCORED', 'STRUCK'].includes(status),
  MUST_PASS: ({ status }) => status === 'MUST_PASS' || status === 'MUST_PASS_LOST',
}
const USUAL_ORDER = Object.keys(OUTCOMES)

const outcomeIndex = (round: string, history: HistoryEntry[]) =>
  history.findIndex(
    // For a round this site doesn't know, look for its name in the history.
    OUTCOMES[round] ?? ((entry) => `${entry.status} ${entry.note}`.toUpperCase().includes(round.toUpperCase())),
  )

export const roundOutcome = (round: string, history: HistoryEntry[]): HistoryEntry | undefined =>
  history[outcomeIndex(round, history)]

/**
 * The rounds a bill had, in the order it went through them. The status history
 * decides. A round it doesn't mention follows the one that usually comes before it.
 */
export function orderRounds(rounds: Iterable<string>, history: HistoryEntry[]): string[] {
  const usual = (round: string) => {
    const index = USUAL_ORDER.indexOf(round)
    return index < 0 ? USUAL_ORDER.length : index
  }
  let previous = -1
  return [...new Set(rounds)]
    .sort((a, b) => usual(a) - usual(b))
    .map((round) => {
      const found = outcomeIndex(round, history)
      const position = found >= 0 ? found : previous + 0.5
      previous = Math.floor(position)
      return { round, position: round === 'MUST_PASS' ? Infinity : position }
    })
    .sort((a, b) => a.position - b.position)
    .map(({ round }) => round)
}

/** Newest first. The companies in a test session are invented, so it is listed only while its own address is open. */
export const listSessions = <T extends SessionSummary>(sessions: T[], open?: string | null): T[] =>
  sessions
    .filter(({ id, dry_run }) => !dry_run || id === open)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))

/** "B04" rather than the full id, which repeats the session's. */
export const billKey = (bill: Bill) =>
  bill.id.startsWith(`${bill.session_id}-`) ? bill.id.slice(bill.session_id.length + 1) : bill.id

export const STALLED_AFTER_MINUTES = 45
export const minutesSince = (iso: string, now = Date.now()) => (now - Date.parse(iso)) / 60_000
