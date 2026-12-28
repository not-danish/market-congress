import { dayName, gain, money, roundMove, settled, shortDay } from './format.ts'
import { lowerFirst, orderLabel } from './labels.ts'
import { fields, list, number, text, type Fields } from './parse.ts'
import type { PortfolioRecord } from './portfolioData.ts'
import { sentences, withoutCodes } from './prose.ts'
import type { Holding, Motion, Order, Portfolio, PortfolioDay, Sale, Stock, Trade } from './types.ts'

/** The figures of portfolios.summary that the page uses. Some are null early on. */
export function readSummary(portfolio: Portfolio) {
  const data = fields(portfolio.summary)
  const read = (name: string) => number(data[name])
  return {
    started: data.started === true,
    cash: read('cash'),
    cashShare: read('cash_pct'),
    invested: read('invested_pct'),
    worstDrop: read('worst_drop_pct'),
    stocks: read('stocks_pct'),
    stocksMarket: read('stocks_market_pct'),
  }
}

export type Summary = ReturnType<typeof readSummary>

export interface Change {
  money: number
  own: number
  market: number | null
  /** Points ahead of the market. */
  lead: number | null
}

/** What both lines gained from one close to another. The gains on record are all counted from the start. */
export function change(days: PortfolioDay[], from: number, to: number): Change {
  const [start, end] = [days[from], days[to]]
  const grew = (before: number, after: number) => ((1 + after / 100) / (1 + before / 100) - 1) * 100
  const own = grew(start.gain_pct, end.gain_pct)
  const market = start.market_pct == null || end.market_pct == null ? null : grew(start.market_pct, end.market_pct)
  return { money: end.value - start.value, own, market, lead: market == null ? null : own - market }
}

export interface Period {
  name: string
  words: string
  /** The close it starts from. */
  from: number
}

const DAY = 86_400_000
const SPANS = [
  ['1W', 7, 'past week'],
  ['1M', 30, 'past month'],
  ['3M', 91, 'past 3 months'],
  ['1Y', 365, 'past year'],
] as const

/** The periods with more history than they cover, and all of it. Each starts at the last close on or before its first day. */
export function periods(days: PortfolioDay[], startsOn: string): Period[] {
  const end = Date.parse(days.at(-1)!.day)
  return [
    ...SPANS.map(([name, span, words]) => ({
      name,
      words,
      from: days.findLastIndex(({ day }) => Date.parse(day) <= end - span * DAY),
    })).filter(({ from }) => from > 0),
    { name: 'All', words: `since ${shortDay(startsOn)}`, from: 0 },
  ]
}

/** "1.62 points ahead of the S&P 500" */
export function versus(lead: number | null, market: string): string {
  if (lead == null) return `No figure for the ${market}`
  const shown = settled(lead)
  return shown === 0 ? `Level with the ${market}` : `${Math.abs(shown).toFixed(2)} points ${shown > 0 ? 'ahead of' : 'behind'} the ${market}`
}

/** "+$671 (+5.31%)", and which way that is. Nothing is neither up nor down. */
export function movement(sum: number, percent: number, currency: string): { words: string; way: 'up' | 'down' | undefined } {
  const way = Math.round(sum) || settled(percent)
  return { words: `${roundMove(sum, currency)} (${gain(percent)})`, way: way > 0 ? 'up' : way < 0 ? 'down' : undefined }
}

export const isSale = ({ side }: Pick<Order, 'side'>) => side === 'SELL'
/** "$115.95 or less" for a buy, "$42.50 or more" for a sale. */
export const limit = (order: Pick<Order, 'side' | 'price' | 'currency'>) =>
  `${money(order.price, order.currency)} or ${isSale(order) ? 'more' : 'less'}`

/** How far the stock has to move from its last close before an order can fill, in percent. 0 if it is there already. */
function gapTo(order: Pick<Order, 'side' | 'price' | 'last_price'>): number | null {
  if (!order.last_price) return null
  const gap = (order.price / order.last_price - 1) * 100
  return isSale(order) ? Math.max(0, gap) : Math.min(0, gap)
}
export function gapWords(order: Pick<Order, 'side' | 'price' | 'last_price'>): string {
  const gap = gapTo(order)
  if (gap == null) return ''
  // Two cents away on a $458 stock is less than 0.01%, but not in range.
  return gap === 0 ? 'In range' : `Has to ${gap < 0 ? 'fall' : 'rise'} ${gain(Math.max(0.01, Math.abs(gap))).slice(1)}`
}

/** The orders still waiting, nearest to their price first. */
export function pendingOrders(orders: Order[]): Order[] {
  const reach = (order: Order) => Math.abs(gapTo(order) ?? Infinity)
  return orders
    .filter(({ status }) => status === 'WAITING')
    .sort((a, b) => reach(a) - reach(b) || a.ticker.localeCompare(b.ticker))
}

export const bySize = (holdings: Holding[]) => holdings.toSorted((a, b) => b.weight_pct - a.weight_pct || a.ticker.localeCompare(b.ticker))

const sameStock = (a: Pick<Stock, 'exchange' | 'ticker'>, b: Pick<Stock, 'exchange' | 'ticker'>) =>
  a.exchange === b.exchange && a.ticker === b.ticker

/** The filled order that bought a stock: the newest, or the one from a given day. */
export function buyOrder(orders: Order[], stock: Pick<Stock, 'exchange' | 'ticker'>, day?: string): Order | undefined {
  return orders
    .filter((order) => order.status === 'FILLED' && !isSale(order) && sameStock(order, stock) && (!day || order.closed_on === day))
    .sort((a, b) => (b.closed_on ?? '').localeCompare(a.closed_on ?? ''))[0]
}

export type Activity = { id: string; day: string } & (
  | { kind: 'sold'; trade: Trade; sale: Sale | undefined }
  | { kind: 'bought'; trade: Trade; order: Order | undefined }
  | { kind: 'ended'; order: Order }
  | { kind: 'vote'; motion: Motion }
  | { kind: 'report'; report: Fields }
)
const KINDS: Activity['kind'][] = ['sold', 'bought', 'ended', 'vote', 'report']

/** Everything that happened, newest first. In a day, the market comes before the evening's votes. */
export function activity({ portfolio, orders, trades, sold, motions }: Pick<PortfolioRecord, 'portfolio' | 'orders' | 'trades' | 'sold' | 'motions'>): Activity[] {
  const report = fields(fields(portfolio.data).report)
  const forOrders = new Set(orders.map(({ motion_id }) => motion_id))
  const rows: Activity[] = [
    ...trades.map((trade): Activity => {
      const { id, day } = trade
      return isSale(trade)
        ? { kind: 'sold', id, day, trade, sale: sold.find((sale) => sameStock(sale, trade) && sale.sold_on === day) }
        : { kind: 'bought', id, day, trade, order: buyOrder(orders, trade, day) }
    }),
    ...orders
      .filter(({ status }) => status !== 'WAITING' && status !== 'FILLED')
      .map((order): Activity => ({ kind: 'ended', id: order.id, day: order.closed_on ?? order.placed ?? '', order })),
    // A motion behind an order shows with that order. The others failed or changed something else.
    ...motions.filter(({ id }) => !forOrders.has(id)).map((motion): Activity => ({ kind: 'vote', id: motion.id, day: motion.day, motion })),
  ]
  if (text(report.health) || list(report.reviews).length > 0) rows.push({ kind: 'report', id: 'report', day: text(report.day) || portfolio.as_of, report })
  return rows
    .filter(({ day }) => day)
    .sort((a, b) => b.day.localeCompare(a.day) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.id.localeCompare(b.id))
}

/** "House 10–1, Senate 4–1", with only the chambers that voted. */
export const counts = ({ house, senate }: Pick<Motion, 'house' | 'senate'>): string =>
  Object.entries({ House: house, Senate: senate })
    .map(([chamber, count]) => [chamber, number(fields(count).yea), number(fields(count).nay)] as const)
    .filter(([, yea, nay]) => yea != null && nay != null)
    .map(([chamber, yea, nay]) => `${chamber} ${yea}–${nay}`)
    .join(', ')

/** The first sentences of a thesis, which are enough for a row. */
export const opening = (words: string | null, count = 2) => sentences(withoutCodes(words ?? '')).slice(0, count).join(' ')

/** A recorded note with a capital: "the Senate moved the price" gives "The Senate moved the price". */
export const noteWords = (note: unknown): string => {
  const words = withoutCodes(text(note)).replace(/\.$/, '')
  return words && words[0].toUpperCase() + words.slice(1)
}

/** The rules in five short lines, with the numbers from portfolios.data.rules. */
export function ruleLines(rules: unknown, market: string, cash: string): string[] {
  const data = fields(rules)
  const [wait, most, sector] = [data.buy_days, data.max_position_pct, data.max_sector_pct].map(number)
  return [
    `A buy order fills only if the market reaches its price ${wait == null ? 'in time' : `within ${wait} trading ${wait === 1 ? 'day' : 'days'}`}.`,
    'A stock is sold at its sell price, at its stop, on its last day or by vote.',
    ...(most != null && sector != null
      ? [`One stock takes at most ${most}% of the portfolio when it’s bought, and one sector at most ${sector}%.`]
      : []),
    `The ${market} line is the same ${cash} in an index fund, bought on the first day.`,
    'No fees, spreads or taxes are counted.',
  ]
}

/** The portfolio's rows that came from one prediction, with only the columns that say what it did. */
export interface Traded {
  holding: Pick<Holding, 'bought_on' | 'paid' | 'currency' | 'gain_pct'> | undefined
  sale: Pick<Sale, 'sold_on' | 'sold_at' | 'currency' | 'gain_pct'> | undefined
  order: Pick<Order, 'side' | 'price' | 'currency' | 'status' | 'note'> | undefined
}

/** What the portfolio did with a prediction, or nothing if it did nothing. */
export function tradedWords({ holding, sale, order }: Traded, now = new Date()): string {
  const on = (day: string | null) => (day ? ` ${dayName(day, now)}` : '')
  if (holding) return `Bought${on(holding.bought_on)} at ${money(holding.paid, holding.currency)}, ${gain(holding.gain_pct)} so far`
  if (sale) return `Sold${on(sale.sold_on)} at ${money(sale.sold_at, sale.currency)}, ${gain(sale.gain_pct)}`
  if (!order) return ''
  if (order.status === 'WAITING') return `Order waiting at ${limit(order)}`
  if (order.status === 'FILLED') return 'Order filled'
  if (order.status === 'EXPIRED') return 'Order lapsed, price never reached'
  const end = { CANCELLED: 'Order cancelled', UNFUNDED: 'Order not placed' }[order.status]
  const note = noteWords(order.note)
  return end ? [end, note && lowerFirst(note)].filter(Boolean).join(', ') : `Order ended: ${lowerFirst(note || orderLabel(order.status))}`
}
