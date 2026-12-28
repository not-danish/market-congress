import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TREASURER } from './cast.ts'
import { axis, keepApart, spread, stretches } from './chart.ts'
import { changed, closeOf, dayName, gain, money, moneyMove, roundMoney } from './format.ts'
import { fieldLabel, motionLabel, orderLabel, soldLabel, stageLabel, termLabel } from './labels.ts'
import { between, bySize, gapWords, orderTitle, readCount, readSummary, ruleLines, sentence, sortOrders, standing, startWords } from './portfolio.ts'
import { fixture } from './portfolioFixture.ts'
import { digest, isCode, withoutCodes } from './prose.ts'
import { billLink, isPortfolio } from './route.ts'

const MINUS = '−'

test('money is written in the currency it is in', () => {
  assert.deepEqual([money(113.5, 'USD'), money(133, 'CAD'), money(1048.5, 'CAD')], ['$113.50', 'C$133.00', 'C$1,048.50'])
  assert.deepEqual([moneyMove(12.5, 'USD'), moneyMove(-2853, 'USD'), moneyMove(0, 'USD')], ['+$12.50', `${MINUS}$2,853.00`, '$0.00'])
  assert.deepEqual([roundMoney(100000, 'USD'), roundMoney(-1042.4, 'USD')], ['$100,000', `${MINUS}$1,042`])
  assert.equal(money(5, 'EUR'), 'EUR 5.00')
})

test('a gain shows its sign, and nothing is not a loss', () => {
  assert.deepEqual([gain(2.73), gain(-3.4), gain(0), gain(null)], ['+2.73%', `${MINUS}3.40%`, '0.00%', 'Not known'])
  assert.deepEqual([gain(-0.004), money(-0.004, 'USD')], ['0.00%', '$0.00'])
})

test('ahead, behind and level are said equally plainly', () => {
  assert.deepEqual(standing(1.62), { place: 'ahead', words: '1.62 points ahead' })
  assert.deepEqual(standing(-4.6), { place: 'behind', words: '4.60 points behind' })
  for (const none of [0, 0.004, -0.004]) assert.deepEqual(standing(none), { place: 'level', words: 'level' })
  assert.equal(standing(null), null)
})

test('the lead comes from the two gains when it is not given', () => {
  const { portfolio } = fixture('ahead')!
  const summary = readSummary({ ...portfolio, summary: { started: true, gain_pct: -1, market_pct: 2 } })
  assert.equal(summary.ahead, -3)
  assert.equal(readSummary({ ...portfolio, summary: null }).ahead, null)
})

test('the price sits between the stop and the sell price', () => {
  assert.equal(between(100, 90, 110), 0.5)
  assert.deepEqual([between(80, 90, 110), between(120, 90, 110)], [0, 1])
  for (const [stop, sell] of [[null, 110], [90, null], [110, 90], [90, 90]] as const) assert.equal(between(100, stop, sell), null)
})

test('an order says its price and how far away it is', () => {
  const buy = { side: 'BUY', ticker: 'LIMA', currency: 'USD', price: 115.95, last_price: 116.79 }
  assert.equal(orderTitle(buy), 'Buy LIMA at $115.95 or less')
  assert.equal(gapWords(buy), 'Has to fall 0.72%')
  assert.equal(gapWords({ ...buy, last_price: 115 }), 'Already low enough')
  const sell = { side: 'SELL', ticker: 'HTLX', currency: 'CAD', price: 110, last_price: 100 }
  assert.equal(orderTitle(sell), 'Sell HTLX at C$110.00 or more')
  assert.equal(gapWords(sell), 'Has to rise 10.00%')
  assert.equal(gapWords({ ...sell, last_price: 111 }), 'Already high enough')
  assert.equal(gapWords({ ...buy, last_price: null }), '')
})

test('waiting orders go by how near they are, the rest by when they ended', () => {
  const { waiting, unfilled } = sortOrders(fixture('ahead')!.orders)
  assert.deepEqual(waiting.map(({ ticker }) => ticker), ['MIKE', 'LIMA', 'BRVO'])
  // A filled order became a holding, so it isn't among those that came to nothing.
  assert.deepEqual(unfilled.map(({ ticker }) => ticker), ['OSCR', 'PAPA', 'QBEC', 'ROMO'])
})

test('a portfolio that has not started says when it does', () => {
  const { portfolio, days, holdings, orders } = fixture('soon')!
  assert.equal(readSummary(portfolio).started, false)
  assert.deepEqual([days.length, holdings.length, sortOrders(orders).waiting.length], [1, 0, 3])
  assert.equal(startWords('2026-12-28', new Date('2026-12-28T03:00:00Z')), 'on Monday, Dec 28')
  assert.equal(startWords('2026-12-28', new Date('2026-12-28T15:00:00Z')), 'today')
})

test('plain dates keep their day, and name the year only when it is far off', () => {
  const now = new Date('2026-12-28T03:00:00Z')
  assert.equal(closeOf('2026-12-24', now), 'Thursday’s close, Dec 24')
  assert.equal(dayName('2027-01-11', now), 'Mon, Jan 11')
  assert.equal(dayName('2025-12-24', now), 'Wed, Dec 24, 2025')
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
  assert.deepEqual(['EXPIRED', 'UNFUNDED', 'PAUSED_BY_CLERK'].map(orderLabel), ['Price never reached', 'Never placed', 'Paused by clerk'])
  assert.deepEqual(['TARGET', 'STOP', 'TIME_UP', 'VOTED', 'NEW_WAY'].map(soldLabel), [
    'Reached its sell price', 'Fell to its stop', 'Its last day ended', 'Congress voted to sell', 'New way',
  ])
  assert.deepEqual(['NOT_CARRIED_OUT', 'FAILED_SENATE', 'TABLED'].map(motionLabel), ['Passed, not carried out', 'Failed in the Senate', 'Tabled'])
  assert.deepEqual(['target', 'stop', 'exit_date'].map(termLabel), ['Sell price', 'Stop', 'Last day'])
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

test('a bill is linked only if its session is public', () => {
  const sessions = [{ id: '2026-12-27-POST' }]
  assert.equal(billLink('2026-12-27-POST-B06', sessions)?.href, '/market-congress/?session=2026-12-27-POST&bill=B06')
  for (const none of ['2026-12-28-POST-B03', 'B06', '', null]) assert.equal(billLink(none, sessions), null)
})

test('the page is chosen by the path, with or without the last slash', () => {
  for (const path of ['/market-congress/portfolio', '/market-congress/portfolio/', '/market-congress/portfolio/index.html']) assert.ok(isPortfolio(path), path)
  for (const path of ['/market-congress', '/market-congress/', '/market-congress/portfolios']) assert.ok(!isPortfolio(path), path)
})

test('the rules come from the data, and still read well without it', () => {
  const lines = ruleLines(
    { buy_days: 3, size_pct: { 0: 10, 60: 12.5, 65: 15 }, max_position_pct: 15, max_sector_pct: 35 },
    'S&P 500',
    '$100,000',
  )
  assert.equal(lines.length, 5)
  assert.match(lines[0], /in 3 trading days, it lapses\.$/)
  assert.equal(
    lines[2],
    'How much it buys depends on the Chief Justice’s conviction score: 15% of the portfolio from a score of 65, 12.5% from 60 and 10% below that. No stock goes above 15% when it’s bought, and no sector above 35%.',
  )
  assert.equal(ruleLines(null, 'S&P 500', '$100,000')[2], 'How much it buys depends on the Chief Justice’s conviction score.')
})

test('a count is read only when the chamber voted', () => {
  assert.deepEqual(readCount({ yea: 10, nay: 1, needs: 6, passed: true }), { yea: 10, nay: 1, needs: 6, passed: true })
  for (const none of [null, {}, { yea: 'x', nay: 1 }]) assert.equal(readCount(none), null)
  assert.equal(sentence('the Senate moved the price from 328.50 to 326.75'), 'The Senate moved the price from 328.50 to 326.75.')
})

test('the axis always includes zero and is never flat', () => {
  const plain = axis([0, 2.73, 1.11])
  assert.deepEqual([plain.low, plain.high, plain.ticks.includes(0)], [0, 3, true])
  for (const values of [[0], [0, 0.01], [0, -0.02], [-3.4, 1.2], [-40, 120]]) {
    const { low, high, ticks, digits } = axis(values)
    assert.ok(low < high && ticks.includes(0) && low <= Math.min(...values) && high >= Math.max(...values), `${values}`)
    assert.equal(new Set(ticks.map((tick) => tick.toFixed(digits))).size, ticks.length)
  }
})

test('dates on the axis are spread out, with the first and the last', () => {
  assert.deepEqual([spread(2, 6), spread(1, 6), spread(0, 6)], [[0, 1], [0], []])
  assert.deepEqual(spread(300, 4), [0, 100, 199, 299])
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
