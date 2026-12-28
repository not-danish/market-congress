// Made-up portfolios in the shape of the real rows, for the tests and for ?fixture=<name> on the
// dev server. Every company and price here is invented. The built site doesn't contain this file.
import type { PortfolioRecord } from './portfolioData.ts'
import type { Holding, Motion, Order, PortfolioDay, Sale } from './types.ts'

const START = 100_000
/** Canadian dollars to US dollars */
const RATE = 0.72
const cents = (value: number) => Math.round(value * 100) / 100

const CLOSED = ['2026-12-25', '2027-01-01']
/** Trading days from Dec 24, 2026: weekdays but for two holidays, which is close enough for a drawing. */
function weekdays(count: number): string[] {
  const days: string[] = []
  for (let time = Date.UTC(2026, 11, 24); days.length < count; time += 86_400_000) {
    const day = new Date(time).toISOString().slice(0, 10)
    if (new Date(time).getUTCDay() % 6 && !CLOSED.includes(day)) days.push(day)
  }
  return days
}

/** Two wandering lines that start at zero and end at the given figures. */
function wander(count: number, own: number, market: number): PortfolioDay[] {
  return weekdays(count).map((day, i) => {
    const way = i / Math.max(1, count - 1)
    const sway = (size: number, turns: number) => Math.sin(way * Math.PI) * size * Math.sin(way * turns + size)
    return { day, gain_pct: cents(own * way + sway(1.6, 17) + sway(0.7, 61)), market_pct: cents(market * way + sway(1.1, 13) + sway(0.4, 47)) }
  })
}

type Line = [ticker: string, name: string, exchange: string, shares: number, paid: number, price: number, stop: number, sell: number, market: number]
const LINES: Line[] = [
  ['ALFA', 'Alfa Systems, Inc.', 'NASDAQ', 104, 121.4, 127.85, 116.2, 129.9, 0.84],
  ['BRVO', 'Bravo Foods Corporation', 'NASDAQ', 255, 41.05, 40.12, 39.3, 44.6, 0.84],
  ['HTLX', 'Hotel Lux and Resorts Limited Partnership', 'TSX', 121, 99.75, 104.3, 95.1, 108.4, 0.41],
  ['CHRL', 'Charlie Rail Holdings', 'NASDAQ', 37, 218.3, 221.06, 209.5, 233.6, 1.02],
  ['DLTA', 'Delta Devices, Inc.', 'NASDAQ', 80, 96.2, 92.71, 92.35, 103.9, 1.37],
  ['ECHO', 'Echo Health Group', 'NASDAQ', 16, 402.1, 419.95, 384, 431, -0.22],
  ['FXTR', 'Foxtrot Energy', 'NASDAQ', 340, 18.36, 18.36, 17.4, 19.9, 0.1],
  ['GOLF', 'Golf and Leisure Brands', 'NASDAQ', 9, 804.5, 821.4, 772, 866, 0.63],
  ['INDG', 'Indigo Semiconductor', 'NASDAQ', 33, 187.25, 199.4, 178.6, 201.3, 0.92],
  ['JLTT', 'Juliett Mines Ltd.', 'TSX', 1200, 6.48, 6.21, 6.05, 7.1, -0.35],
  ['KILO', 'Kilo Logistics', 'NASDAQ', 27, 141.9, 143.02, 136.4, 151.2, 0.2],
]
const THESIS =
  'Orders rose 14% last quarter, the fastest in three years, and the company raised its full-year guide on Dec 17 [E-B12]. Two brokers lifted their targets after that. The stock has held above its pre-results price since.'

const holding = ([ticker, name, exchange, shares, paid, price, stop, sell, market]: Line, i: number): Holding => {
  const [currency, rate] = exchange === 'TSX' ? ['CAD', RATE] : ['USD', 1]
  return {
    ticker, name, exchange, currency, shares, paid, price,
    sector_group: i % 2 ? 'CONSUMER' : 'Industrials',
    price_day: exchange === 'TSX' ? '2027-01-07' : '2027-01-08',
    value: cents(shares * price * rate),
    weight_pct: 0,
    gain: cents(shares * (price - paid) * rate),
    gain_pct: cents((price / paid - 1) * 100),
    market_pct: market,
    sell_price: sell,
    stop_price: stop,
    bought_on: '2026-12-29',
    last_day: '2027-01-12',
    days_left: i === 1 ? 1 : 2 + (i % 4),
    conviction: 57 + i,
    expected_pct: 4.2,
    bill_id: i === 0 ? '2026-12-27-POST-B06' : `2026-12-28-POST-B0${i}`,
    thesis: THESIS,
    data: {
      invalidation: [`A close below ${stop}, the lowest price since results`, 'A cut to the full-year guide'],
      changes:
        i === 0
          ? [
              { day: '2027-01-04', field: 'stop', before: 112.5, after: stop },
              { day: '2027-01-05', field: 'exit_date', before: '2027-01-08', after: '2027-01-12' },
              { day: '2027-01-06', field: 'target', before: 126, after: sell },
            ]
          : [],
    },
  }
}

const order = (ticker: string, status: string, rest: Partial<Order>): Order => ({
  id: `made-${ticker}-${status}`,
  side: 'BUY',
  ticker,
  exchange: 'NASDAQ',
  name: `${ticker} Industries`,
  currency: 'USD',
  price: 100,
  shares: 80,
  weight_pct: 10,
  sell_price: 106,
  stop_price: 96,
  last_day: '2027-01-20',
  last_price: 101.5,
  status,
  placed: '2027-01-08',
  valid_from: '2027-01-11',
  valid_until: '2027-01-13',
  closed_on: status === 'WAITING' ? null : '2027-01-07',
  note: null,
  conviction: 58,
  expected_pct: 3.9,
  thesis: THESIS,
  bill_id: null,
  motion_id: null,
  ...rest,
})

const ORDERS: Order[] = [
  order('LIMA', 'WAITING', { name: 'Lima Water', price: 115.95, last_price: 116.79, bill_id: '2026-12-27-POST-B01' }),
  order('MIKE', 'WAITING', { exchange: 'TSX', currency: 'CAD', price: 1048.5, last_price: 1040.1, motion_id: 'made-M01', valid_from: '2027-01-12' }),
  order('BRVO', 'WAITING', { side: 'SELL', price: 42.5, last_price: 40.12, shares: 255, weight_pct: null, motion_id: 'made-M02' }),
  order('NOVA', 'FILLED', {}),
  order('OSCR', 'EXPIRED', { price: 71.2, note: 'the lowest price in its three days was 72.05' }),
  order('PAPA', 'UNFUNDED', { closed_on: '2027-01-06', note: 'it would have put 41% of the portfolio in one sector, above the 35% limit' }),
  order('QBEC', 'CANCELLED', { exchange: 'TSX', currency: 'CAD', closed_on: '2027-01-05' }),
  order('ROMO', 'PAUSED_BY_CLERK', { closed_on: '2027-01-04', note: 'Trading in the stock was halted.' }),
]

const sale = (i: number, ticker: string, why: string, paid: number, sold_at: number, market_pct: number | null, currency = 'USD'): Sale => ({
  id: `made-sale-${i}`,
  ticker,
  exchange: currency === 'CAD' ? 'TSX' : 'NASDAQ',
  name: `${ticker} Holdings, Inc.`,
  currency,
  shares: 60,
  paid,
  sold_at,
  bought_on: '2026-12-28',
  sold_on: `2027-01-0${Math.max(1, 8 - (i % 8))}`,
  gain: cents(60 * (sold_at - paid) * (currency === 'CAD' ? RATE : 1)),
  gain_pct: cents((sold_at / paid - 1) * 100),
  market_pct,
  why,
  bill_id: i === 0 ? '2026-12-25-POST-B01' : null,
})
const SOLD: Sale[] = [
  sale(0, 'SIRA', 'TARGET', 88.1, 93.4, 0.51),
  sale(1, 'TANG', 'STOP', 1204.75, 1157.2, -0.38),
  sale(2, 'UNFM', 'TIME_UP', 14.02, 14.02, 0.77, 'CAD'),
  sale(3, 'VCTR', 'VOTED', 52.6, 53.15, null),
  sale(4, 'WSKY', 'HALTED_FOR_GOOD', 33.3, 31.9, 0.12),
  ...Array.from({ length: 8 }, (_, i) => sale(5 + i, `XR${i}`, i % 2 ? 'TARGET' : 'STOP', 40 + i, 41 + i * 0.9, 0.3)),
]

const HOUSE = 'AI ENERGY CRYPTO ASIA METALS MACRO CANADA EARNINGS TAPE BEAR SECTORS'.split(' ').map((name) => `REP-${name}`)
const SENATE = 'FUNDAMENTALS QUANT REDTEAM MACRO MICRO'.split(' ').map((name) => `SEN-${name}`)
const motion = (id: string, status: string, title: string, yeas: [house: number, senate: number | null], rest: Partial<Motion> = {}): Motion => {
  const ballots = (members: string[], yea: number) =>
    members.map((member_id, i) => ({
      member_id,
      vote: i < yea ? 'YEA' : i === yea ? 'NAY' : 'PRESENT',
      price: i === 1 ? 115.5 : null,
      reason: i === 2 ? '' : 'Orders rose 14% last quarter [E-B12], and the price is close to where the idea began [E-PF-RCI.B, E-MADE-404].',
    }))
  const count = (yea: number, of: number, needs: number) => ({ yea, nay: of - yea, needs, passed: yea >= needs })
  return {
    id,
    session_id: '2027-01-08-POST',
    day: '2027-01-08',
    moved_by: 'TREASURER',
    currency: 'USD',
    title,
    case_for: 'Orders rose 14% last quarter, the fastest in three years [E-B12]. The price is back where the idea began [E-PF-RCI.B].',
    case_against: 'The stock has already risen 5.2% in five days, and one broker cut its target.',
    status,
    house: count(yeas[0], 11, 6),
    senate: yeas[1] == null ? null : count(yeas[1], 5, 3),
    notes: [],
    evidence: [
      { id: 'E-B12', claim: 'Orders rose 14% in the quarter to Nov 30, the fastest since 2023.', source: 'Company results', url: 'https://example.com/results', as_of: '2026-12-17T16:05:00-05:00' },
      { id: 'E-PF-RCI.B', claim: 'The portfolio paid C$51.20 on Dec 29.', source: 'Portfolio record', url: null, as_of: '2027-01-08' },
    ],
    votes: [...ballots(HOUSE, yeas[0]), ...(yeas[1] == null ? [] : ballots(SENATE, yeas[1]))],
    ...rest,
  }
}
const MOTIONS: Motion[] = [
  motion('made-M01', 'CARRIED_OUT', 'Buy MIKE at C$1,048.50 or less, up to 10% of the portfolio', [9, 4], { currency: 'CAD', notes: ['the Senate moved the price from 1052.00 to 1048.50'] }),
  motion('made-M02', 'CARRIED_OUT', 'Sell all of BRVO at $42.50 or better', [8, 3], { moved_by: 'HOUSE', case_against: '' }),
  motion('made-M03', 'NOT_CARRIED_OUT', 'Buy PAPA at $100.00 or less, up to 15% of the portfolio', [7, 5], { notes: ['it would have put 41% of the portfolio in one sector, above the 35% limit'] }),
  motion('made-M04', 'FAILED_HOUSE', 'Raise the stop of DLTA to $94.10', [4, null]),
  motion('made-M05', 'FAILED_SENATE', 'Keep ECHO until Tue, Jan 19', [6, 2]),
  motion('made-M06', 'TABLED_FOR_NOW', 'Sell half of GOLF at $830.00 or better', [5, null], { moved_by: 'CLERK', evidence: [], votes: [], house: null }),
  ...Array.from({ length: 5 }, (_, i) => motion(`made-old-${i}`, 'CARRIED_OUT', `Buy XR${i} at $4${i}.00 or less, up to 10% of the portfolio`, [10, 5], { day: '2027-01-07' })),
]

const RULES = { buy_days: 3, sell_days: 2, size_pct: { '0': 10, '60': 12.5, '65': 15 }, max_sector_pct: 35, max_position_pct: 15 }

interface Plan {
  days?: number
  own?: number
  market?: number
  stocks?: number
  bare?: boolean
}
const PLANS: Record<string, Plan> = {
  ahead: {},
  behind: { own: -3.42, market: 1.18 },
  level: { own: 1.2, market: 1.204 },
  two: { days: 2, own: 0.12, market: 0.31, stocks: 2 },
  three: { days: 3, own: -0.21, market: -0.64, stocks: 3 },
  long: { days: 300, own: 14.37, market: 13.92 },
  cash: { days: 4, own: 0, market: -0.72, stocks: 0, bare: true },
}

/** A made-up portfolio. `soon` hasn't started, `missing` has no row and `error` can't be loaded. */
export function fixture(name: string): PortfolioRecord | null {
  if (name === 'missing') return null
  if (name === 'error') throw new Error('Made-up failure')
  const { days: count = 10, own = 2.73, market = 1.11, stocks = LINES.length, bare = false } = PLANS[name] ?? {}
  const soon = name === 'soon'
  const days = soon ? wander(1, 0, 0) : wander(count, own, market)
  const value = soon ? START : START * (1 + own / 100)
  const held = soon ? [] : LINES.slice(0, stocks).map(holding)
  const invested = held.reduce((sum, stock) => sum + stock.value, 0)
  const cash = cents(value - invested)
  const holdings = held.map((stock) => ({ ...stock, weight_pct: cents((stock.value / value) * 100) }))
  const early = soon || bare
  const sold = early || stocks < 5 ? [] : SOLD
  return {
    portfolio: {
      id: 'main',
      currency: 'USD',
      starting_cash: START,
      starts_on: '2026-12-28',
      as_of: days.at(-1)!.day,
      session_id: '2027-01-08-POST',
      summary: {
        started: !soon,
        value: cents(value),
        gain: cents(value - START),
        gain_pct: soon ? 0 : own,
        market_pct: soon ? 0 : market,
        ahead_pts: soon ? 0 : cents(own - market),
        invested_pct: cents((invested / value) * 100),
        cash,
        cash_pct: cents((cash / value) * 100),
        worst_drop_pct: sold.length ? -3.21 : 0,
        stocks_pct: early ? null : 1.94,
        stocks_market_pct: early ? null : 0.61,
        winners: sold.filter((each) => each.gain > 0).length,
        avg_sold_pct: sold.length ? 0.88 : null,
      },
      data: {
        market: { name: 'S&P 500', symbol: 'SPY' },
        rules: RULES,
        report: bare
          ? {}
          : {
              day: '2027-01-08',
              health: 'The portfolio is spread over three sectors and no stock is above its limit. What worries me most is DLTA, which sits 0.4% above its stop.',
              reviews: early
                ? []
                : [
                    { ticker: 'ALFA', exchange: 'NASDAQ', verdict: 'KEEP', reason: 'Orders are still rising, and the price is 2% from where it is sold [E-PF-ALFA].' },
                    { ticker: 'DLTA', exchange: 'NASDAQ', verdict: 'CHANGE', reason: 'The guide was cut on Jan 6, so the stop should be closer.' },
                  ],
            },
      },
    },
    days,
    holdings,
    orders: bare ? [] : ORDERS.filter((each) => !soon || each.status === 'WAITING'),
    sold,
    motions: bare ? [] : MOTIONS,
  }
}
