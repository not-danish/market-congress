// Made-up portfolios in the shape of the real rows, for the tests and for ?fixture=<name> on the
// dev server. Every company and price here is invented. The built site doesn't contain this file.
import type { PortfolioRecord } from './portfolioData.ts'
import type { Holding, Motion, Order, PortfolioDay, Sale, Trade } from './types.ts'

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
    const gain_pct = cents(own * way + sway(1.6, 17) + sway(0.7, 61))
    return { day, value: cents(START * (1 + gain_pct / 100)), gain_pct, market_pct: cents(market * way + sway(1.1, 13) + sway(0.4, 47)) }
  })
}

type Line = [ticker: string, name: string, exchange: string, shares: number, paid: number, price: number, stop: number, sell: number, market: number, bought: string, last: string]
const LINES: Line[] = [
  ['ALFA', 'Alfa Systems, Inc.', 'NASDAQ', 104, 121.4, 127.85, 116.2, 129.9, 0.84, '2026-12-28', '2027-01-12'],
  ['BRVO', 'Bravo Foods Corporation', 'NASDAQ', 255, 41.05, 40.12, 39.3, 44.6, 0.84, '2026-12-28', '2027-01-11'],
  ['HTLX', 'Hotel Lux and Resorts Limited Partnership', 'TSX', 121, 99.75, 104.3, 95.1, 108.4, 0.41, '2026-12-28', '2027-01-12'],
  ['CHRL', 'Charlie Rail Ltd.', 'NASDAQ', 37, 218.3, 221.06, 209.5, 233.6, 1.02, '2026-12-28', '2027-01-19'],
  ['DLTA', 'Delta Devices, Inc.', 'NASDAQ', 80, 96.2, 92.71, 92.35, 103.9, 1.37, '2026-12-29', '2027-01-12'],
  ['ECHO.UN', 'Echo Health and Long-Term Care Properties Trust of North America', 'TSX', 23, 402.1, 419.95, 384, 431, -0.22, '2026-12-29', '2027-01-12'],
  ['FXTR', 'Foxtrot Energy Company', 'NASDAQ', 340, 18.36, 18.36, 17.4, 19.9, 0.1, '2026-12-29', '2027-01-12'],
  ['GOLF', 'Golf and Leisure Brands', 'NASDAQ', 9, 804.5, 821.4, 772, 866, 0.63, '2026-12-29', '2027-01-13'],
  ['INDG', 'Indigo Semiconductor Inc.', 'NASDAQ', 33, 187.25, 199.4, 178.6, 201.3, 0.92, '2027-01-06', '2027-01-12'],
  ['JLTT', 'Juliett Mines Ltd.', 'TSX', 1200, 6.48, 6.21, 6.05, 7.1, -0.35, '2026-12-30', '2027-01-13'],
  ['KILO', 'Kilo Logistics', 'NASDAQ', 27, 141.9, 143.02, 136.4, 151.2, 0.2, '2027-01-08', '2027-01-22'],
]
const THESIS =
  'Orders rose 14% last quarter, the fastest in three years [E-B12]. The company raised its full-year guide on Dec 17. Two brokers lifted their targets after that, and the stock has held above its pre-results price since.'
const money = (exchange: string): [currency: string, rate: number] => (exchange === 'TSX' ? ['CAD', RATE] : ['USD', 1])

const holding = ([ticker, name, exchange, shares, paid, price, stop, sell, market, bought, last]: Line): Holding => {
  const [currency, rate] = money(exchange)
  return {
    ticker, name, exchange, currency, paid, price,
    value: cents(shares * price * rate),
    weight_pct: 0,
    gain: cents(shares * (price - paid) * rate),
    gain_pct: cents((price / paid - 1) * 100),
    market_pct: market,
    sell_price: sell,
    stop_price: stop,
    bought_on: bought,
    last_day: last,
    // No motion led to this one, so its debate is the public bill's.
    bill_id: ticker === 'HTLX' ? '2026-12-27-POST-B06' : null,
    thesis: THESIS,
  }
}

const order = (ticker: string, status: string, rest: Partial<Order>): Order => ({
  id: `made-${ticker}-${status}`,
  side: 'BUY',
  ticker,
  exchange: 'NASDAQ',
  name: `${ticker} Industries, Inc.`,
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
  valid_until: '2027-01-13',
  closed_on: status === 'WAITING' ? null : '2027-01-07',
  note: null,
  thesis: THESIS,
  bill_id: null,
  motion_id: null,
  ...rest,
})

const ORDERS: Order[] = [
  order('LIMA', 'WAITING', { name: 'Lima Water, Inc.', price: 115.95, last_price: 116.79, sell_price: 122.4, stop_price: 111.3, bill_id: '2026-12-27-POST-B01' }),
  order('MIKE', 'WAITING', { exchange: 'TSX', currency: 'CAD', name: 'Mike Industries Limited', price: 1048.5, last_price: 1040.1, sell_price: 1102, stop_price: 1008, valid_until: '2027-01-14', motion_id: 'made-M01' }),
  order('BRVO', 'WAITING', { side: 'SELL', name: 'Bravo Foods Corporation', price: 42.5, last_price: 40.12, shares: 255, weight_pct: null, sell_price: null, stop_price: null, last_day: null, motion_id: 'made-M02' }),
  // An earlier order for a stock it holds: the newer one, from LINES, is the one to show.
  order('ALFA', 'FILLED', { id: 'made-ALFA-old', closed_on: '2026-12-01', thesis: 'An older idea.', motion_id: 'made-M03' }),
  order('GOLF', 'FILLED', { id: 'made-GOLF-half', side: 'SELL', name: 'Golf and Leisure Brands', closed_on: '2027-01-05', thesis: 'A sale has no thesis.', motion_id: 'made-M09' }),
  order('VCTR', 'FILLED', { id: 'made-VCTR-all', side: 'SELL', name: 'Victor Optics', closed_on: '2027-01-04', motion_id: 'made-M10' }),
  order('OSCR', 'EXPIRED', { name: 'Oscar Industries, Inc.' }),
  order('NOVA', 'EXPIRED', { name: 'Nova Paper Corp.', closed_on: '2027-01-05', note: 'the lowest price in its three days was 72.05' }),
  order('PAPA', 'UNFUNDED', { name: 'Papa Metals', closed_on: '2027-01-05', note: 'it would have put 41% of the portfolio in one sector, above the 35% limit', motion_id: 'made-M03' }),
  order('QBEC', 'CANCELLED', { exchange: 'TSX', currency: 'CAD', name: 'Quebec Hydrogen Inc.', closed_on: '2027-01-05' }),
  order('ROMO', 'PAUSED_BY_CLERK', { name: 'Romeo Air', closed_on: '2027-01-04' }),
]
/** The filled order behind a holding. Every second one came from a motion. */
const bought = ([ticker, name, exchange, shares, paid, , stop, sell, , day, last]: Line, i: number): Order =>
  order(ticker, 'FILLED', {
    name, exchange, shares, price: paid,
    currency: money(exchange)[0],
    sell_price: sell,
    stop_price: stop,
    last_day: last,
    closed_on: day,
    placed: '2026-12-27',
    bill_id: ticker === 'HTLX' ? '2026-12-27-POST-B06' : null,
    motion_id: i % 2 ? null : ticker === 'HTLX' ? null : `made-${ticker}`,
  })

const trade = (day: string, side: string, [ticker, name, exchange]: [string, string, string], shares: number, price: number, rest: Partial<Trade> = {}): Trade => {
  const [currency, rate] = money(exchange)
  return {
    id: `made-${day}-${side}-${ticker}`, day, side, ticker, name, exchange, currency, shares, price,
    amount: cents(shares * price * rate),
    why: null, gain: null, gain_pct: null, bill_id: null, motion_id: null,
    ...rest,
  }
}
const purchase = (line: Line, i: number): Trade => {
  const [ticker, name, exchange, shares, paid, , , , , day] = line
  const { bill_id, motion_id } = bought(line, i)
  return trade(day, 'BUY', [ticker, name, exchange], shares, paid, { bill_id, motion_id })
}

type Exit = [ticker: string, name: string, exchange: string, shares: number, paid: number, sold: number, why: string, from: string, to: string, market: number | null]
const EXITS: Exit[] = [
  ['SIRA', 'Sierra Holdings, Inc.', 'NASDAQ', 60, 88.1, 93.4, 'TARGET', '2026-12-28', '2027-01-08', 0.51],
  ['TANG', 'Tango Holdings Corp.', 'NASDAQ', 20, 206.55, 198.4, 'STOP', '2026-12-29', '2027-01-07', -0.38],
  ['UNFM', 'Uniform Tailors Inc.', 'TSX', 310, 14.02, 14.02, 'TIME_UP', '2026-12-29', '2027-01-05', 0.77],
  ['VCTR', 'Victor Optics', 'NASDAQ', 60, 52.6, 53.15, 'VOTED', '2026-12-28', '2027-01-04', null],
  ['WSKY', 'Whiskey Glass Works', 'NASDAQ', 60, 33.3, 31.9, 'HALTED_FOR_GOOD', '2026-12-28', '2026-12-31', 0.12],
]
const exit = ([ticker, name, exchange, shares, paid, sold, why, , day]: Exit): Trade =>
  trade(day, 'SELL', [ticker, name, exchange], shares, sold, {
    why,
    gain: cents(shares * (sold - paid) * money(exchange)[1]),
    gain_pct: cents((sold / paid - 1) * 100),
    motion_id: why === 'VOTED' ? 'made-M10' : null,
    bill_id: ticker === 'SIRA' ? '2026-12-25-POST-B01' : null,
  })
const SOLD: Sale[] = EXITS.map(([ticker, name, exchange, , paid, sold_at, , bought_on, sold_on, market_pct]) => ({
  id: `made-sale-${ticker}`, ticker, name, exchange, paid, sold_at, bought_on, sold_on, market_pct,
  currency: money(exchange)[0],
  gain_pct: cents((sold_at / paid - 1) * 100),
  bill_id: null,
}))
const SALES: Trade[] = [
  ...EXITS.map(exit),
  // Half of a holding was sold, so there is no row in portfolio_sold.
  trade('2027-01-05', 'SELL', ['GOLF', 'Golf and Leisure Brands', 'NASDAQ'], 9, 812.3, { why: 'VOTED', gain: 70.2, gain_pct: 0.97, motion_id: 'made-M09' }),
]

const HOUSE = 'AI ENERGY CRYPTO ASIA METALS MACRO CANADA EARNINGS TAPE BEAR SECTORS'.split(' ').map((name) => `REP-${name}`)
const SENATE = 'FUNDAMENTALS QUANT REDTEAM MACRO MICRO'.split(' ').map((name) => `SEN-${name}`)
const motion = (id: string, day: string, ticker: string, status: string, title: string, yeas: [house: number, senate: number | null], rest: Partial<Motion> = {}): Motion => {
  const ballots = (members: string[], yea: number) =>
    members.map((member_id, i) => ({
      member_id,
      vote: i < yea ? 'YEA' : i === yea ? 'NAY' : 'PRESENT',
      price: i === 1 ? 115.5 : null,
      reason: i === 2 ? '' : 'Orders rose 14% last quarter [E-B12], and the price is close to where the idea began [E-PF-RCI.B, E-MADE-404].',
    }))
  const count = (yea: number, of: number, needs: number) => ({ yea, nay: of - yea, needs, passed: yea >= needs })
  return {
    id, day, ticker, status, title,
    currency: 'USD',
    case_for: 'Orders rose 14% last quarter, and the price is back where the idea began [E-B12, E-PF-RCI.B].',
    case_against: 'The stock has already risen 5.2% in five days, and one broker cut its target.',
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
  motion('made-M01', '2027-01-08', 'MIKE', 'CARRIED_OUT', 'Buy MIKE at C$1,048.50 or less, up to 10% of the portfolio', [10, 4], { currency: 'CAD', notes: ['the Senate moved the price from 1052.00 to 1048.50'] }),
  motion('made-M02', '2027-01-08', 'BRVO', 'CARRIED_OUT', 'Sell all of BRVO at $42.50 or better', [8, 3], { case_against: '' }),
  motion('made-M03', '2027-01-05', 'PAPA', 'NOT_CARRIED_OUT', 'Buy PAPA at $100.00 or less, up to 15% of the portfolio', [7, 5]),
  motion('made-M09', '2027-01-04', 'GOLF', 'CARRIED_OUT', 'Sell half of GOLF at $810.00 or better', [9, 4]),
  motion('made-M10', '2026-12-31', 'VCTR', 'CARRIED_OUT', 'Sell all of VCTR at $53.00 or better', [7, 3]),
  // These have no order, so each has a row of its own.
  motion('made-M04', '2027-01-08', 'CHRL', 'CARRIED_OUT', 'Keep CHRL until Tue, Jan 19', [8, 4]),
  motion('made-M05', '2027-01-06', 'DLTA', 'FAILED_HOUSE', 'Sell half of DLTA', [4, null]),
  motion('made-M06', '2027-01-05', 'ECHO.UN', 'FAILED_SENATE', 'Raise the stop of ECHO.UN to C$396.00', [6, 2]),
  motion('made-M07', '2026-12-31', 'WSKY', 'NOT_CARRIED_OUT', 'Raise the sell price of WSKY to $36.20', [9, 5], { notes: ['the stock had been sold that morning'] }),
  motion('made-M08', '2027-01-04', 'GOLF', 'TABLED_FOR_NOW', 'Lower the stop of GOLF to $760.00', [5, null], { ticker: null, evidence: [], votes: [], house: null }),
  ...LINES.filter((line, i) => bought(line, i).motion_id).map(([ticker]) =>
    motion(`made-${ticker}`, '2026-12-27', ticker, 'CARRIED_OUT', `Buy ${ticker}, up to 10% of the portfolio`, [10, 4]),
  ),
]

const RULES = { buy_days: 3, sell_days: 2, max_sector_pct: 35, max_position_pct: 15 }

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

/** The furthest the value fell from a high, in percent. */
const worstDrop = (days: PortfolioDay[]) => {
  let high = -Infinity
  return cents(Math.min(...days.map(({ value }) => (value / (high = Math.max(high, value)) - 1) * 100)))
}

/** A made-up portfolio. `soon` hasn't started, `missing` has no row and `error` can't be loaded. */
export function fixture(name: string): PortfolioRecord | null {
  if (name === 'missing') return null
  if (name === 'error') throw new Error('Made-up failure')
  const { days: count = 10, own = 2.73, market = 1.11, stocks = LINES.length, bare = false } = PLANS[name] ?? {}
  const soon = name === 'soon'
  const days = soon ? wander(1, 0, 0) : wander(count, own, market)
  const { day: asOf, value } = days.at(-1)!
  const lines = soon ? [] : LINES.slice(0, stocks)
  const held = lines.map(holding)
  const invested = held.reduce((sum, stock) => sum + stock.value, 0)
  const cash = cents(value - invested)
  const early = soon || bare
  const past = (day: string | null) => day != null && day <= asOf
  return {
    portfolio: {
      currency: 'USD',
      starting_cash: START,
      starts_on: '2026-12-28',
      as_of: asOf,
      summary: {
        started: !soon,
        invested_pct: cents((invested / value) * 100),
        cash,
        cash_pct: cents((cash / value) * 100),
        worst_drop_pct: worstDrop(days),
        stocks_pct: early ? null : 1.94,
        stocks_market_pct: early ? null : 0.61,
      },
      data: {
        market: { name: 'S&P 500', symbol: 'SPY' },
        rules: RULES,
        report: bare
          ? {}
          : {
              day: soon ? '2026-12-27' : asOf,
              health: 'The portfolio is spread over three sectors. No stock is above its limit [E-PF-ALFA]. What worries me most is Delta Devices, which sits 0.4% above its stop.',
              reviews: soon
                ? []
                : [
                    { ticker: 'ALFA', exchange: 'NASDAQ', verdict: 'KEEP', reason: 'Orders are still rising, and the price is 2% from where it is sold [E-PF-ALFA].' },
                    { ticker: 'DLTA', exchange: 'NASDAQ', verdict: 'CHANGE', reason: 'The guide was cut on Jan 6, so the stop should be closer.' },
                  ],
            },
      },
    },
    days,
    holdings: held.map((stock) => ({ ...stock, weight_pct: cents((stock.value / value) * 100) })),
    orders: bare
      ? []
      : [...ORDERS.filter(({ status, closed_on }) => status === 'WAITING' || (!soon && past(closed_on))), ...lines.map(bought)],
    trades: [...lines.map(purchase), ...(early ? [] : SALES.filter(({ day }) => past(day)))],
    sold: early ? [] : SOLD.filter(({ sold_on }) => past(sold_on)),
    // Before the start, the only motions are those behind the waiting orders.
    motions: bare ? [] : MOTIONS.filter(({ id, day }) => past(day) || id === 'made-M01' || id === 'made-M02'),
  }
}
