/** SOME_CODE becomes "Some code". Used for anything not in the tables below. */
export function humanize(code: string): string {
  const words = code.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!words) return 'Unknown'
  const plain = words === words.toUpperCase() ? words.toLowerCase() : words
  return plain.charAt(0).toUpperCase() + plain.slice(1)
}

/** For a label used mid-sentence. Keeps the capitals in names such as "House". */
export const lowerFirst = (label: string) => label.charAt(0).toLowerCase() + label.slice(1)

const lookup = (table: Record<string, string>) => (code: string | null | undefined) =>
  code ? (table[code] ?? humanize(code)) : 'Unknown'

const ROUNDS: Record<string, string> = {
  HOUSE_FLOOR: 'House floor',
  SENATE_REVIEW: 'Senate review',
  HOUSE_CONCUR: 'House concurrence',
  COUNTER: 'Counter-version',
  CONFERENCE: 'Conference',
  SENATE_FINAL: 'Senate final',
  PRESIDENT_1: 'President',
  VETO_RESPONSE_1: 'Veto response',
  VETO_AMEND: 'Amended bill',
  PRESIDENT_2: 'President, second look',
  VETO_RESPONSE_2: 'Second veto response',
  JUDGE: 'Chief Justice',
  MUST_PASS: 'Must-pass vote',
}
export const roundLabel = lookup(ROUNDS)

// Only what a round's name and result don't already say.
const ROUND_NOTES: Record<string, string> = {
  SENATE_REVIEW: 'Advice only, not a passing vote.',
  HOUSE_CONCUR: 'On the bill as it came back from the Senate.',
  CONFERENCE: 'On the compromise written in conference.',
  VETO_AMEND: 'On the bill as amended after the veto.',
  MUST_PASS: 'Nothing survived, so both chambers rank a shortlist and one bill must pass.',
}
export const roundNote = (round: string) => ROUND_NOTES[round] ?? ''

export const stageLabel = lookup({
  ...ROUNDS,
  OPEN: 'Opening',
  PRIOR_REVIEW: 'Review of earlier picks',
  OPEN_REVIEW: 'Review of open picks',
  RESEARCH: 'Research',
  NOMINATE: 'Filing bills',
  DOCKET: 'Setting the docket',
  SENATE_AMEND: 'Senate amendments',
  SENATE_AMENDMENTS: 'Senate amendments',
  COUNTER_DRAFT: 'Drafting the counter-version',
  CONFERENCE_DRAFT: 'Drafting the conference version',
  VETO_AMEND_DRAFT: 'Amending after the veto',
  PRESIDENT: 'President',
  VETO_RESPONSE: 'Veto response',
  JUDICIAL: 'Chief Justice',
  JUDICIAL_BLIND: 'Chief Justice, blind review',
  JUDICIAL_RULING: 'Chief Justice, ruling',
  JUDICIAL_ADVISORY: 'Chief Justice, advice',
  MUST_PASS_TALLY: 'Counting the must-pass vote',
  MEDIUM_TERM: '1 to 2 week buys',
  INTRADAY: 'Intraday revision',
  TREASURER: 'Reviewing the portfolio',
  PUBLISH: 'Preparing the briefing',
  DONE: 'Finished',
})

export const statusLabel = lookup({
  DOCKET: 'On the docket',
  PASSED_HOUSE: 'Passed the House',
  FAILED_HOUSE: 'Failed in the House',
  LOST_COMPETING: 'Lost to a competing bill',
  FORWARDED: 'Sent to the Senate',
  PASSED_NOT_FORWARDED: 'Passed the House, not forwarded',
  CONCURRED: 'Agreed by the House',
  NOT_CONCURRED: "Rejected by the House",
  COUNTER_DRAFTED: 'Counter-version drafted',
  TO_CONFERENCE: 'Sent to conference',
  CONFERENCE_DRAFTED: 'Conference version drafted',
  DIED_CONFERENCE: 'Died in conference',
  DIED_SENATE: 'Failed in the Senate',
  ENROLLED: 'Sent to the President',
  ENACTED: 'Became law',
  VETOED: 'Vetoed',
  VETOED_2: 'Vetoed again',
  AMEND_PATH: 'Being amended after the veto',
  VETO_AMEND_DRAFTED: 'Amended after the veto',
  REPASSED: 'Passed again after the veto',
  DIED_VETO_AMEND: 'Amended bill failed',
  OVERRIDDEN: 'Veto overridden',
  SUSTAINED: 'Veto sustained',
  UPHELD: 'Upheld',
  UPHELD_RESCORED: 'Upheld, rescored',
  STRUCK: 'Struck down',
  PUBLISHED: 'Published',
  ALSO_ENACTED: 'Upheld, not published',
  RESERVE: 'Called from reserve',
  MUST_PASS: 'Won the must-pass vote',
  MUST_PASS_LOST: 'Lost the must-pass vote',
})

export const listLabel = lookup({
  NASDAQ_RISE: 'NASDAQ, rise',
  NASDAQ_FALL: 'NASDAQ, sharp fall',
  TSX_RISE: 'TSX, rise',
  TSX_FALL: 'TSX, sharp fall',
  NASDAQ_MEDIUM: 'NASDAQ, 1 to 2 week buy',
  TSX_MEDIUM: 'TSX, 1 to 2 week buy',
})

export const metricLabel = lookup({
  open_to_close: 'open to close',
  close_to_close: 'close to close',
  quote_to_close: 'quote to close',
  open_to_exit: 'open to exit',
  quote_to_exit: 'quote to exit',
})

export const enactedLabel = lookup({
  signed: 'Signed by the President',
  signed_after_amendment: 'Signed after an amendment',
  without_signature: 'Became law without a signature',
  override: 'Enacted over a veto',
  override_2: 'Enacted over a second veto',
  must_pass: 'Chosen in the must-pass vote',
  must_pass_default: 'Chosen by default in the must-pass vote',
})

export const fieldLabel = lookup({
  'claim.p_direction': 'Chance',
  'claim.base_move_pct': 'If right',
  'claim.range_pct': 'Range',
  'claim.base_move_pct / range_pct': 'If right, and range',
  risk_disclosures: 'Risks',
  invalidation: 'What would prove it wrong',
  mechanism: 'Thesis',
  net_call: 'Net call',
  evidence_ids: 'Evidence',
  'prices.buy_limit': 'Price to buy at',
  'prices.target': 'Sell price',
  'prices.stop': 'Stop',
  senate_strike_recommended: 'Senate recommends striking the bill',
})

// The portfolio
/** Why an order came to nothing. */
export const orderLabel = lookup({
  EXPIRED: 'Its price was never reached',
  CANCELLED: 'Cancelled before it filled',
  UNFUNDED: 'Never placed',
})
/** What became of it, after "Order for Oscar Industries". */
export const orderEnd = (status: string) =>
  ({ EXPIRED: 'lapsed', CANCELLED: 'was cancelled', UNFUNDED: 'wasn’t placed' })[status] ?? 'ended'

export const soldLabel = lookup({
  TARGET: 'Reached its sell price',
  STOP: 'Fell to its stop',
  TIME_UP: 'Its last day ended',
  VOTED: 'Congress voted to sell',
})

/** Which chamber stopped a motion is in the counts beside it. */
export const motionLabel = lookup({
  CARRIED_OUT: 'Passed',
  NOT_CARRIED_OUT: 'Passed, not carried out',
  FAILED_HOUSE: 'Failed',
  FAILED_SENATE: 'Failed',
})

const VETO_GROUNDS: Record<string, string> = {
  V1: 'Single source',
  V2: 'Unresolved counter-evidence',
  V3: 'Priced in',
  V4: 'Concentration',
  V5: 'Regime conflict',
  V6: 'Overconfidence',
  V7: 'Event risk',
  V8: 'Eligibility or data doubt',
}
export const groundLabel = (code: string) => VETO_GROUNDS[code] ?? code

const STANDARDS: Record<string, string> = {
  J1: 'Grounding',
  J2: 'Validity',
  J3: 'Reasoning',
  J4: 'Calibration',
  J5: 'Procedure',
  J6: 'Slate coherence',
}
export const standardLabel = (code: string) => STANDARDS[code] ?? code

/** Spells out the codes inside a clerk's note, such as "vetoed: V3". */
export const readableNote = (note: string) =>
  note
    .replace(/\bV[1-8]\b/g, (code) => lowerFirst(groundLabel(code)))
    .replace(/\b[A-Z]+(?:_[A-Z0-9]+)+\b|\bUPHELD\b|\bSTRUCK\b/g, (code) => lowerFirst(statusLabel(code)))

// How a vote is drawn. "for" and "against" are about the bill, so OVERRIDE is
// for it and SUSTAIN is against it.
export type VoteKind =
  | 'for'
  | 'change'
  | 'against'
  | 'present'
  | 'absent'
  | 'void'
  | 'rank1'
  | 'rank2'
  | 'rank3'
  | 'other'
  | 'none'

const VOTES: Record<string, [string, VoteKind]> = {
  YEA: ['Yea', 'for'],
  NAY: ['Nay', 'against'],
  PRESENT: ['Present', 'present'],
  ABSENT: ['Absent', 'absent'],
  SUPPORT: ['Support', 'for'],
  SUPPORT_IF_AMENDED: ['Support if amended', 'change'],
  OPPOSE: ['Oppose', 'against'],
  SIGN: ['Sign', 'for'],
  VETO: ['Veto', 'against'],
  NONE: ['No action', 'absent'],
  OVERRIDE: ['Override', 'for'],
  AMEND: ['Amend', 'change'],
  SUSTAIN: ['Sustain the veto', 'against'],
  UPHELD: ['Upheld', 'for'],
  UPHELD_RESCORED: ['Upheld, rescored', 'change'],
  STRUCK: ['Struck down', 'against'],
  RANK_1: ['Ranked 1st', 'rank1'],
  RANK_2: ['Ranked 2nd', 'rank2'],
  RANK_3: ['Ranked 3rd', 'rank3'],
  // Not a stored value: see voteKey in logic.ts.
  YEA_VOIDED: ['Yea, voided', 'void'],
}
export const voteLabel = (key: string) => VOTES[key]?.[0] ?? humanize(key)
export const voteKind = (key: string): VoteKind => VOTES[key]?.[1] ?? 'other'
/** Order in which counts are listed. */
export const VOTE_ORDER = Object.keys(VOTES)
