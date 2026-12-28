import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TREASURER } from './cast.ts'
import { keepApart, stretches } from './chart.ts'
import { changed, closeOf, companyName, dayName, gain, money, percentMove, roundMoney, roundMove, runs, shortDay, weekdayOf } from './format.ts'
import { fieldLabel, motionLabel, orderEnd, orderLabel, soldLabel, stageLabel } from './labels.ts'
import { outlook } from './move.ts'
import {
  activity,
  buyOrder,
  bySize,
  change,
  counts,
  gapWords,
  limit,
  movement,
  noteWords,
  opening,
  pendingOrders,
  periods,
  readSummary,
  ruleLines,
  tradedWords,
  versus,
} from './portfolio.ts'
import { fixture } from './portfolioFixture.ts'
import { digest, isCode, nameCodes, withoutCodes } from './prose.ts'
import { billLink, isPortfolio } from './route.ts'
import type { PortfolioDay } from './types.ts'

const MINUS = '−'

test('money is written in the currency it is in', () => {
  assert.deepEqual([money(113.5, 'USD'), money(133, 'CAD'), money(1048.5, 'CAD')], ['$113.50', 'C$133.00', 'C$1,048.50'])
  assert.deepEqual([roundMove(2730, 'USD'), roundMove(-80.4, 'USD'), roundMove(-0.4, 'USD')], ['+$2,730', `${MINUS}$80`, '$0'])
  assert.deepEqual([roundMoney(100000, 'USD'), roundMoney(-1042.4, 'USD')], ['$100,000', `${MINUS}$1,042`])
  assert.equal(money(5, 'EUR'), 'EUR 5.00')
})

test('a gain shows its sign, and nothing is not a loss', () => {
  assert.deepEqual([gain(2.73), gain(-3.4), gain(0), gain(null)], ['+2.73%', `${MINUS}3.40%`, '0.00%', 'Not known'])
  assert.deepEqual([gain(-0.004), money(-0.004, 'USD')], ['0.00%', '$0.00'])
})

test('plain dates keep their day, and name the year only when it is far off', () => {
  const now = new Date('2026-12-28T03:00:00Z')
  assert.equal(closeOf('2026-12-24', now), 'Thursday’s close, Dec 24')
  assert.equal(dayName('2027-01-11', now), 'Mon, Jan 11')
  assert.equal(dayName('2025-12-24', now), 'Wed, Dec 24, 2025')
  assert.deepEqual([shortDay('2026-12-28', now), shortDay('2025-01-08', now), weekdayOf('2027-01-08')], ['Dec 28', 'Jan 8, 2025', 'Friday'])
})

test('the shares of the portfolio and the cash make 100%', () => {
  for (const name of ['ahead', 'behind', 'level', 'two', 'three', 'long', 'cash']) {
    const { portfolio, holdings } = fixture(name)!
    const { cashShare, invested } = readSummary(portfolio)
    const total = holdings.reduce((sum, holding) => sum + holding.weight_pct, cashShare!)
    assert.ok(Math.abs(total - 100) < 0.1, `${name}: ${total}`)
    assert.ok(cashShare! >= 0 && Math.abs(invested! + cashShare! - 100) < 0.02, name)
  }
  const sizes = bySize(fixture('ahead')!.holdings).map(({ weight_pct }) => weight_pct)
  assert.deepEqual(sizes, sizes.toSorted((a, b) => b - a))
})

test('codes have names, and new ones stay readable', () => {
  assert.deepEqual(['EXPIRED', 'UNFUNDED', 'PAUSED_BY_CLERK'].map(orderLabel), ['Its price was never reached', 'Never placed', 'Paused by clerk'])
  assert.deepEqual(['EXPIRED', 'CANCELLED', 'UNFUNDED', 'PAUSED_BY_CLERK'].map(orderEnd), ['lapsed', 'was cancelled', 'wasn’t placed', 'ended'])
  assert.deepEqual(['TARGET', 'STOP', 'TIME_UP', 'VOTED', 'NEW_WAY'].map(soldLabel), [
    'Reached its sell price', 'Fell to its stop', 'Its last day ended', 'Congress voted to sell', 'New way',
  ])
  assert.deepEqual(['CARRIED_OUT', 'NOT_CARRIED_OUT', 'FAILED_HOUSE', 'FAILED_SENATE', 'TABLED'].map(motionLabel), [
    'Passed', 'Passed, not carried out', 'Failed', 'Failed', 'Tabled',
  ])
  assert.deepEqual(['prices.buy_limit', 'prices.target', 'prices.stop'].map(fieldLabel), ['Price to buy at', 'Sell price', 'Stop'])
  assert.equal(stageLabel('TREASURER'), 'Reviewing the portfolio')
  assert.equal(TREASURER.name, 'The Treasurer')
})

test('a changed price is written as money', () => {
  assert.deepEqual(changed('prices.stop', 111.27, 109.2, 'USD'), { removed: ['$111.27'], added: ['$109.20'] })
  assert.deepEqual(changed('prices.target', null, 120.5, 'CAD'), { removed: [], added: ['C$120.50'] })
})

test('evidence codes are lifted out whatever they end in', () => {
  const codes = ['E-B12', 'E-PF-CTAS', 'E-PF-RCI.B', 'E-SENFUNDAMENTALS-BKRQ3', 'E-TREASURER-006', 'E-CRSEQUITIES-Y91']
  const { words, codes: found } = digest(`The price is back where it began [${codes.join(', ')}].`)
  assert.deepEqual([words, found], ['The price is back where it began.', codes])
  assert.ok(codes.every(isCode))
  assert.ok(!isCode('E-B12 and more') && !isCode('Not a code'))
  assert.equal(withoutCodes('Rates rose [E-CRSNEWS-010, E-PF-RCI.B]. Oil fell (E-B12).'), 'Rates rose. Oil fell.')
})

test('a code inside a sentence becomes words', () => {
  const numberOf = (code: string) => (code === 'E-US-007' ? 3 : 0)
  assert.equal(nameCodes('It rests on E-US-007 and E-CRSEQUITIES-Y33. E-US-007 is firm [E-US-007].', numberOf), 'It rests on source 3 and one source. Source 3 is firm [E-US-007].')
  assert.equal(withoutCodes('E-US-007 and E-US-008 disagree, and E-MINI futures fell.'), 'One source and another source disagree, and E-MINI futures fell.')
  assert.equal(withoutCodes('Derived from E-CRSGLOBALMACRO-Y06, -Y05, -028'), 'Derived from several sources')
})

test('a bill is linked only if its session is public', () => {
  const sessions = [{ id: '2026-12-27-POST' }]
  assert.equal(billLink('2026-12-27-POST-B06', sessions)?.href, '/market-congress/?session=2026-12-27-POST&bill=B06')
  for (const none of ['2026-12-28-POST-B03', 'B06', '', null]) assert.equal(billLink(none, sessions), null)
})

test('the page is chosen by the path, with or without the last slash', () => {
  for (const path of ['/market-congress/portfolio', '/market-congress/portfolio/', '/market-congress/portfolio/index.html']) assert.ok(isPortfolio(path), path)
  for (const path of ['/market-congress', '/market-congress/', '/market-congress/portfolios']) assert.ok(!isPortfolio(path), path)
})

test('the names at the ends of the lines never overlap', () => {
  assert.deepEqual(keepApart(100, 200, 40, 0, 400), [100, 200])
  assert.deepEqual(keepApart(100, 100, 40, 0, 400), [80, 120])
  assert.deepEqual(keepApart(110, 100, 40, 0, 400), [125, 85])
  assert.deepEqual(keepApart(5, 6, 40, 10, 400), [10, 50])
  assert.deepEqual(keepApart(398, 399, 40, 0, 400), [360, 400])
})

test('no line is drawn through a day without a figure', () => {
  assert.deepEqual(stretches([0, 1, null, 2]), [[0, 1], [3]])
  assert.deepEqual(stretches([null]), [])
})

const day = (day: string, gain_pct: number, market_pct: number | null, value = 100_000 * (1 + gain_pct / 100)): PortfolioDay => ({ day, value, gain_pct, market_pct })

test('a gain between two closes is worked out from the gains since the start', () => {
  const days = [day('2026-12-31', 1.94, 1.35, 101_940), day('2027-01-08', 2.73, 1.11, 102_730)]
  const { money, own, market, lead } = change(days, 0, 1)
  assert.deepEqual([money, gain(own), gain(market)], [790, '+0.77%', `${MINUS}0.24%`])
  assert.equal(versus(lead, 'S&P 500'), '1.01 points ahead of the S&P 500')
  assert.deepEqual(change([days[0], day('2027-01-08', 2.73, null)], 0, 1).lead, null)
})

test('ahead, behind and level are said equally plainly', () => {
  assert.equal(versus(-2.05, 'S&P 500'), '2.05 points behind the S&P 500')
  for (const none of [0, 0.004, -0.004]) assert.equal(versus(none, 'S&P 500'), 'Level with the S&P 500')
  assert.equal(versus(null, 'S&P 500'), 'No figure for the S&P 500')
})

test('only a gain or a loss has a colour', () => {
  assert.deepEqual(movement(671.2, 5.31, 'USD'), { words: '+$671 (+5.31%)', way: 'up' })
  assert.deepEqual(movement(-80, -0.08, 'USD'), { words: `${MINUS}$80 (${MINUS}0.08%)`, way: 'down' })
  assert.deepEqual(movement(0.2, 0.001, 'USD'), { words: '$0 (0.00%)', way: undefined })
})

test('a period shows only once there is more history than it covers', () => {
  const names = (...dates: string[]) => periods(dates.map((date) => day(date, 0, 0)), '2026-12-28').map(({ name, from }) => `${name} ${from}`)
  assert.deepEqual(names('2026-12-24', '2026-12-28'), ['All 0'])
  // Exactly a week is the whole history, so 1W would say the same as All.
  assert.deepEqual(names('2026-12-24', '2026-12-28', '2026-12-31'), ['All 0'])
  assert.deepEqual(names('2026-12-24', '2026-12-28', '2027-01-04'), ['1W 1', 'All 0'])
  // Jan 1 was a holiday, so the week before Jan 8 starts at the close of Dec 31.
  assert.deepEqual(names('2026-12-24', '2026-12-28', '2026-12-31', '2027-01-04', '2027-01-08'), ['1W 2', 'All 0'])
  assert.deepEqual(periods(fixture('long')!.days, '2026-12-28').map(({ name }) => name), ['1W', '1M', '3M', '1Y', 'All'])
  assert.deepEqual(periods(fixture('ahead')!.days, '2026-12-28').map(({ name }) => name), ['1W', 'All'])
})

test('waiting orders go by how near they are, and say how far that is', () => {
  assert.deepEqual(pendingOrders(fixture('ahead')!.orders).map((order) => `${order.ticker} ${gapWords(order)}`), [
    'MIKE In range', 'LIMA Has to fall 0.72%', 'BRVO Has to rise 5.93%',
  ])
  const buy = { side: 'BUY', price: 115.95, last_price: 115, currency: 'USD' }
  assert.deepEqual([gapWords(buy), limit(buy)], ['In range', '$115.95 or less'])
  assert.deepEqual([gapWords({ ...buy, side: 'SELL' }), limit({ ...buy, side: 'SELL' })], ['Has to rise 0.83%', '$115.95 or more'])
  // Two cents above a $458 price is less than 0.01%, but not in range.
  assert.equal(gapWords({ side: 'BUY', price: 458, last_price: 458.02 }), 'Has to fall 0.01%')
  assert.equal(gapWords({ ...buy, last_price: null }), '')
})

test('the activity has every kind of row, newest day first', () => {
  const record = fixture('ahead')!
  const rows = activity(record)
  assert.deepEqual(rows.map(({ day }) => day), rows.map(({ day }) => day).toSorted().reverse())
  assert.deepEqual(rows.slice(0, 6).map(({ kind }) => kind), ['sold', 'bought', 'vote', 'report', 'sold', 'ended'])
  assert.equal(new Set(rows.map(({ id }) => id)).size, rows.length)

  const some = <K extends (typeof rows)[number]['kind']>(kind: K) => rows.filter((row): row is Extract<typeof row, { kind: K }> => row.kind === kind)
  assert.equal(some('sold').length + some('bought').length, record.trades.length)
  assert.deepEqual(new Set(some('sold').map(({ trade }) => trade.why)), new Set(['TARGET', 'STOP', 'TIME_UP', 'VOTED', 'HALTED_FOR_GOOD']))
  assert.deepEqual(new Set(some('ended').map(({ order }) => order.status)), new Set(['EXPIRED', 'UNFUNDED', 'CANCELLED', 'PAUSED_BY_CLERK']))
  assert.deepEqual(new Set(some('vote').map(({ motion }) => motionLabel(motion.status))), new Set(['Passed', 'Failed', 'Passed, not carried out', 'Tabled for now']))
  // Those behind an order show with that order.
  assert.ok(some('vote').every(({ motion }) => record.orders.every(({ motion_id }) => motion_id !== motion.id)))

  // A sale of only a part has no row in portfolio_sold.
  const sale = (ticker: string) => some('sold').find(({ trade }) => trade.ticker === ticker)!.sale
  assert.equal(sale('GOLF'), undefined)
  assert.equal(sale('SIRA')?.sold_on, '2027-01-08')
  // A purchase finds its order, and so does what it became.
  assert.ok(some('bought').every(({ trade, order }) => order?.ticker === trade.ticker && order.closed_on === trade.day))
  assert.ok(record.holdings.every((holding) => buyOrder(record.orders, holding)?.status === 'FILLED'))

  assert.deepEqual(activity({ ...record, orders: [], trades: [], motions: [], portfolio: { ...record.portfolio, data: null } }), [])
})

test('a portfolio that has not started has orders but no holdings', () => {
  const { portfolio, days, holdings, orders } = fixture('soon')!
  assert.equal(readSummary(portfolio).started, false)
  assert.deepEqual([days.length, holdings.length, pendingOrders(orders).length], [1, 0, 3])
})

test('a company goes by its name without the legal ending', () => {
  const names = {
    'Gilead Sciences, Inc.': 'Gilead Sciences',
    'Canadian Pacific Kansas City Limited': 'Canadian Pacific Kansas City',
    'Nasdaq, Inc.': 'Nasdaq',
    'Microsoft Corporation': 'Microsoft',
    'Alphabet Inc.': 'Alphabet',
    // Not an ending when nothing would be left, or when it is part of a word.
    'Limited': 'Limited',
    'Costco': 'Costco',
  }
  assert.deepEqual(Object.keys(names).map(companyName), Object.values(names))
})

const prediction = (direction: string, claim: object, judge?: object, probability: number | null = null) => outlook({ direction, probability, data: { claim, judge } })

test('a prediction averages being right and being wrong', () => {
  // Bills B01 and B06 of the session after the close on Dec 27.
  const { average, ...rest } = prediction('UP', { base_move_pct: 4.2, range_pct: [-3.4, 6.5], p_direction: 0.56 }, { base_move_pct: 4, range_pct: [-3.4, 6], p: 0.55 }, 0.55)
  assert.deepEqual(rest, { chance: 0.55, right: 4, wrong: -3.4, best: 6 })
  assert.equal(percentMove(average), '+0.7%')
  assert.equal(percentMove(prediction('UP', { base_move_pct: 4, range_pct: [-3.1, 6.5] }, { base_move_pct: 4, range_pct: [-2.8, 5.8], p: 0.55 }).average), '+0.9%')
  // A fall is wrong at the top of its range.
  const fall = prediction('DOWN', { base_move_pct: -3, range_pct: [-5, 2], p_direction: 0.6 })
  assert.deepEqual([fall.right, fall.wrong, fall.best, fall.average!.toFixed(2)], [-3, 2, -5, '-1.00'])
  assert.equal(prediction('UP', { base_move_pct: 4 }, undefined, 0.5).average, null)
})

test('a prediction says when it runs', () => {
  const now = new Date('2026-12-28T03:00:00Z')
  assert.equal(runs({ metric: 'open_to_exit', entry_date: '2026-12-28', exit_date: '2027-01-11' }, now), 'From the open on Mon, Dec 28 to the close on Mon, Jan 11')
  assert.equal(runs({ metric: 'open_to_close' }, now), 'Open to close')
  assert.equal(runs(null, now), '')
})

test('a prediction says what the portfolio did with it', () => {
  const now = new Date('2027-01-08T22:00:00Z')
  const none = { holding: undefined, sale: undefined, order: undefined }
  const order = (status: string, note: string | null = null) => tradedWords({ ...none, order: { side: 'BUY', price: 163.9, currency: 'USD', status, note } }, now)
  const holding = { bought_on: '2026-12-28', paid: 163.2, currency: 'USD', gain_pct: 2.1 }
  const sale = { sold_on: '2027-01-08', sold_at: 173.73, currency: 'USD', gain_pct: 6.45 }
  assert.equal(order('WAITING'), 'Order waiting at $163.90 or less')
  assert.equal(tradedWords({ ...none, holding, sale }, now), 'Bought Mon, Dec 28 at $163.20, +2.10% so far')
  assert.equal(tradedWords({ ...none, sale }, now), 'Sold Fri, Jan 8 at $173.73, +6.45%')
  assert.equal(order('EXPIRED', 'The lowest price was 165.10.'), 'Order lapsed, price never reached')
  assert.equal(order('UNFUNDED', 'Not enough cash.'), 'Order not placed, not enough cash')
  assert.equal(order('CANCELLED'), 'Order cancelled')
  assert.equal(tradedWords(none, now), '')
})

test('the rules come from the data, and still read well without it', () => {
  const lines = ruleLines({ buy_days: 3, max_position_pct: 15, max_sector_pct: 35 }, 'S&P 500', '$100,000')
  assert.deepEqual(lines, [
    'A buy order fills only if the market reaches its price within 3 trading days.',
    'A stock is sold at its sell price, at its stop, on its last day or by vote.',
    'One stock takes at most 15% of the portfolio when it’s bought, and one sector at most 35%.',
    'The S&P 500 line is the same $100,000 in an index fund, bought on the first day.',
    'No fees, spreads or taxes are counted.',
  ])
  assert.equal(ruleLines(null, 'S&P 500', '$100,000').length, 4)
})

test('a count names only the chambers that voted', () => {
  assert.equal(counts({ house: { yea: 10, nay: 1 }, senate: { yea: 4, nay: 1 } }), 'House 10–1, Senate 4–1')
  assert.equal(counts({ house: { yea: 4, nay: 7 }, senate: null }), 'House 4–7')
  assert.equal(counts({ house: {}, senate: { yea: 'x', nay: 1 } }), '')
})

test('a row shows the start of a long text', () => {
  assert.equal(opening('Orders rose [E-US-001]. The guide went up. A third point.'), 'Orders rose. The guide went up.')
  assert.equal(opening(null), '')
  assert.equal(noteWords('the Senate moved the price from 328.50 to 326.75.'), 'The Senate moved the price from 328.50 to 326.75')
})
