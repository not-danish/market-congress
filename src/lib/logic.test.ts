import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coverage, nameOf } from './cast.ts'
import { changed, changeValue, sessionLabel, targetDays } from './format.ts'
import { humanize, readableNote, stageLabel, voteLabel } from './labels.ts'
import { gauge, listSessions, orderRounds, reasonOf, score, tally } from './logic.ts'
import { webUrl, type HistoryEntry } from './parse.ts'
import { digest, sentences } from './prose.ts'
import type { Vote } from './types.ts'

const votes = (round: string, prefix: string, ...groups: [vote: string, count: number, data?: unknown][]): Vote[] =>
  groups
    .flatMap(([vote, count, data = {}]) => Array.from({ length: count }, () => ({ vote, data })))
    .map(({ vote, data }, i) => ({
      bill_id: 'B01',
      round,
      member_id: `${prefix}-${i}`,
      vote,
      conviction: null,
      probability: null,
      reason: null,
      data,
    }))
const chamberOf = (id: string) => (id.startsWith('REP') ? 'House' : 'Senate')
const history = (...entries: [status: string, note?: string][]): HistoryEntry[] =>
  entries.map(([status, note = '']) => ({ time: '', status, note }))

test('a voided YEA does not count towards the six the House needs', () => {
  const roundVotes = votes('HOUSE_FLOOR', 'REP', ['YEA', 5], ['YEA', 1, { voided: true }], ['NAY', 5])
  const result = tally('HOUSE_FLOOR', 'House', roundVotes, chamberOf)
  assert.deepEqual(result?.counts, [['YEA', 5], ['NAY', 5], ['YEA_VOIDED', 1]])
  assert.equal(result?.needed?.reached, false)
  assert.equal(score(result), '5–6')
})

test('an override needs 8 in the House and 4 in the Senate', () => {
  const reached = (chamber: 'House' | 'Senate', prefix: string, count: number) =>
    tally('VETO_RESPONSE_1', chamber, votes('VETO_RESPONSE_1', prefix, ['OVERRIDE', count]), chamberOf)?.needed?.reached
  assert.deepEqual([reached('House', 'REP', 7), reached('House', 'REP', 8)], [false, true])
  assert.deepEqual([reached('Senate', 'SEN', 3), reached('Senate', 'SEN', 4)], [false, true])
})

test('the line on the chamber is where the vote has to get to', () => {
  const line = (round: string, chamber: 'House' | 'Senate', outcome: string, ...groups: [vote: string, count: number][]) => {
    const result = tally(round, chamber, votes(round, chamber === 'House' ? 'REP' : 'SEN', ...groups), chamberOf)!
    const { of, counts, line } = gauge(result, outcome)
    return { score: result.counts.reduce((sum, [key, count]) => sum + (counts(key) ? count : 0), 0), of, ...line }
  }
  assert.deepEqual(line('HOUSE_FLOOR', 'House', 'PASSED_HOUSE', ['YEA', 8], ['NAY', 3]), { score: 8, of: 11, needs: 6, to: 'pass' })
  assert.deepEqual(line('VETO_RESPONSE_1', 'Senate', 'OVERRIDDEN', ['OVERRIDE', 4], ['AMEND', 1]), { score: 4, of: 5, needs: 4, to: 'override' })
  // A majority to override or amend sends a vetoed bill back for changes.
  assert.deepEqual(line('VETO_RESPONSE_1', 'House', 'AMEND_PATH', ['OVERRIDE', 2], ['AMEND', 6], ['SUSTAIN', 3]), { score: 8, of: 11, needs: 6, to: 'amend' })
  // Advice has no line. The score counts the first stance.
  assert.deepEqual(line('SENATE_REVIEW', 'Senate', '', ['SUPPORT', 4], ['OPPOSE', 1]), { score: 4, of: 5 })
})

test('unknown rounds and votes are counted without a threshold', () => {
  const result = tally('NEW_ROUND', 'Senate', votes('NEW_ROUND', 'SEN', ['MAYBE_LATER', 2]), chamberOf)
  assert.deepEqual(result, { chamber: 'Senate', counts: [['MAYBE_LATER', 2]] })
  assert.equal(voteLabel('MAYBE_LATER'), 'Maybe later')
})

test('counter-version comes before conference, whatever order the votes arrive in', () => {
  const rounds = ['JUDGE', 'CONFERENCE', 'PRESIDENT_1', 'COUNTER', 'HOUSE_CONCUR', 'SENATE_REVIEW', 'HOUSE_FLOOR']
  const expected = [
    'HOUSE_FLOOR', 'SENATE_REVIEW', 'HOUSE_CONCUR', 'COUNTER', 'CONFERENCE', 'PRESIDENT_1', 'JUDGE',
  ]
  const recorded = history(
    ['PASSED_HOUSE'], ['FORWARDED'], ['NOT_CONCURRED'], ['TO_CONFERENCE', 'counter version failed'],
    ['ENROLLED', 'conference version passed both chambers'], ['ENACTED'], ['UPHELD'],
  )
  assert.deepEqual(orderRounds(rounds, recorded), expected)
  assert.deepEqual(orderRounds(rounds, []), expected)
})

test('the must-pass vote comes last and the history places unknown rounds', () => {
  assert.deepEqual(orderRounds(['MUST_PASS', 'NEW_ROUND', 'JUDGE', 'HOUSE_FLOOR'], []), [
    'HOUSE_FLOOR', 'JUDGE', 'NEW_ROUND', 'MUST_PASS',
  ])
  const recorded = history(['PASSED_HOUSE'], ['NEW_ROUND_DONE'], ['STRUCK'], ['MUST_PASS'])
  assert.deepEqual(orderRounds(['MUST_PASS', 'NEW_ROUND', 'JUDGE', 'HOUSE_FLOOR'], recorded), [
    'HOUSE_FLOOR', 'NEW_ROUND', 'JUDGE', 'MUST_PASS',
  ])
})

test('sessions are listed newest first, a test one only while it is open', () => {
  const session = (id: string, created_at: string, dry_run: boolean) => ({ id, created_at, dry_run, mode: 'PRE' })
  const all = [
    session('test', '2026-12-30T12:00:00Z', true),
    session('older', '2026-12-28T12:00:00Z', false),
    session('newer', '2026-12-29T12:00:00Z', false),
  ]
  assert.deepEqual(listSessions(all).map(({ id }) => id), ['newer', 'older'])
  assert.deepEqual(listSessions(all, 'older').map(({ id }) => id), ['newer', 'older'])
  assert.deepEqual(listSessions(all, 'test').map(({ id }) => id), ['test', 'newer', 'older'])
})

test('codes and stored changes are readable', () => {
  assert.equal(stageLabel('HOUSE_FLOOR'), 'House floor')
  assert.equal(stageLabel('SOME_NEW_STAGE'), 'Some new stage')
  assert.equal(humanize(''), 'Unknown')
  assert.equal(readableNote('vetoed: V3'), 'vetoed: priced in')
  assert.deepEqual(changeValue('claim.base_move_pct / range_pct', [-2, [-3.2, -0.8]]), ['−2.0% (−3.2% to −0.8%)'])
  assert.deepEqual(changeValue('risk_disclosures', null), [])
  assert.deepEqual(changeValue('anything', { some_key: ['a', 1] }), ['Some key: a, 1'])
})

test('predictions are for today only on that day in Toronto', () => {
  const targets = { TSX: '2026-12-21', NASDAQ: '2026-12-21' }
  assert.equal(targetDays(targets, new Date('2026-12-22T03:00:00Z')), null)
  assert.deepEqual(targetDays(targets, new Date('2026-12-22T14:00:00Z')), ['Monday, Dec 21'])
  assert.deepEqual(targetDays({ TSX: '2026-12-28', NASDAQ: '2026-12-24' }), ['Thursday, Dec 24', 'Monday, Dec 28'])
  for (const missing of [null, {}, { TSX: 'soon' }]) assert.deepEqual(targetDays(missing), [])
})

test('a session names its year only when it is not this one', () => {
  const now = new Date('2026-12-22T14:00:00Z')
  assert.equal(sessionLabel({ id: '2026-12-18-POST-TEST' }, now), 'Fri, Dec 18, after the close')
  assert.equal(sessionLabel({ id: '2025-12-18-PRE' }, now), 'Thu, Dec 18, 2025, before the open')
})

test('a member without a short name goes by their title', () => {
  const member = (id: string, title: string) => ({ id, title, chamber: 'House', lens: null, watches: null, bias: null, sort_order: null })
  const bear = member('REP-BEAR', 'Representative for the Short Side and Forensic Risk')
  const added = member('REP-NEW', 'Representative for Shipping (acting)')
  assert.deepEqual([nameOf(bear), coverage(bear)], ['Rep. Bear', 'Short Side and Forensic Risk'])
  assert.deepEqual([nameOf(added), coverage(added)], ['Representative for Shipping', 'Shipping'])
})

test('a vote gives its reason, or the alternate theory from a Senate review', () => {
  const [plain] = votes('SENATE_REVIEW', 'SEN', ['OPPOSE', 1])
  const data = { alternate_theory: { text: 'The move fades.', probability: 0.3 } }
  assert.deepEqual(reasonOf({ ...plain, reason: ' Priced in. ', data }), { kind: 'reason', words: 'Priced in.', chance: null })
  assert.deepEqual(reasonOf({ ...plain, data }), { kind: 'theory', words: 'The move fades.', chance: 0.3 })
  for (const none of [{}, null, { alternate_theory: 'x' }, { alternate_theory: { text: 7n } }])
    assert.equal(reasonOf({ ...plain, reason: ' ', data: none }).kind, 'none')
})

test('only http and https URLs become links', () => {
  assert.equal(webUrl('https://example.com/x'), 'https://example.com/x')
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'not a url', null, 7]) assert.equal(webUrl(bad), null)
})

test('paragraphs split into sentences, not at decimals or abbreviations', () => {
  assert.deepEqual(sentences('EPS rose 3.5% to $1.41. U.S. yields eased [E-US-001]. "Priced in," said Baird Inc. on Dec 2.'), [
    'EPS rose 3.5% to $1.41.',
    'U.S. yields eased [E-US-001].',
    '"Priced in," said Baird Inc. on Dec 2.',
  ])
  assert.deepEqual(sentences(''), [])
})

test('a bullet keeps the recorded words, lifts out its codes and marks one phrase', () => {
  const marked = (text: string) => {
    const { words, key } = digest(text)
    return key && words.slice(key.start, key.end)
  }
  const bullet = digest('The stock is 3.5% above its pre-results close and has held it [E-CRSANSWERS2-015, E-CRSHORIZON-Y02]. No date is set.')
  assert.equal(bullet.words, 'The stock is 3.5% above its pre-results close and has held it. No date is set.')
  assert.deepEqual(bullet.codes, ['E-CRSANSWERS2-015', 'E-CRSHORIZON-Y02'])
  assert.equal(bullet.words.slice(0, bullet.lead), 'The stock is 3.5% above its pre-results close and has held it.')
  assert.equal(marked('The stock is 3.5% above its pre-results close and has held it.'), 'stock is 3.5% above its pre-results close')
  assert.equal(marked('Wells Fargo and UBS lifted targets to $255 and $262, though the average is only $226.07.'), 'lifted targets to $255 and $262')
  // Marking "drift after a guidance rise" alone would say the opposite.
  assert.equal(marked('The pack has no counted base rate for drift after a guidance rise.'), null)
  assert.equal(marked('If Seaport is right, 2027 estimates fall, but not in this window.'), null)
  assert.equal(marked('Next results are estimated for Mar 24, outside the hold.'), null)
})

test('an amendment shows only what it took out and put in', () => {
  assert.deepEqual(changed('mechanism', 'It rose. It held 3.5%.', 'It rose. It fell.'), { removed: ['It held 3.5%.'], added: ['It fell.'] })
  assert.deepEqual(changed('risk_disclosures', null, 'A risk. In two parts.'), { removed: [], added: ['A risk.', 'In two parts.'] })
  assert.deepEqual(changed('invalidation', ['A', 'B'], ['B', 'C']), { removed: ['A'], added: ['C'] })
  assert.deepEqual(changed('claim.p_direction', 0.55, 0.55), { removed: [], added: [] })
  assert.deepEqual(changed('counter_evidence', [], [{ id: 'E-US-001', note: 'Not cheap.' }]).added, ['Not cheap. [E-US-001]'])
})
