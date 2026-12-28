import { gain, longDayName, money, settled, today } from './format.ts'
import { fields, number, text } from './parse.ts'
import type { Holding, Order, Portfolio } from './types.ts'

/** The figures of portfolios.summary that the page uses. Some are null early on. */
export function readSummary(portfolio: Portfolio) {
  const data = fields(portfolio.summary)
  const read = (name: string) => number(data[name])
  const [own, market] = [read('gain_pct'), read('market_pct')]
  return {
    started: data.started === true,
    value: read('value'),
    gain: read('gain'),
    own,
    market,
    ahead: read('ahead_pts') ?? (own != null && market != null ? own - market : null),
    invested: read('invested_pct'),
    cash: read('cash'),
    cashShare: read('cash_pct'),
    worstDrop: read('worst_drop_pct'),
    stocks: read('stocks_pct'),
    stocksMarket: read('stocks_market_pct'),
    winners: read('winners'),
    averageSale: read('avg_sold_pct'),
  }
}
export type Summary = ReturnType<typeof readSummary>

/** Ahead of the market, behind it or level, in the words the page uses for it. */
export function standing(points: number | null): { place: 'ahead' | 'behind' | 'level'; words: string } | null {
  if (points == null) return null
  const shown = settled(points)
  if (shown === 0) return { place: 'level', words: 'level' }
  const place = shown > 0 ? 'ahead' : 'behind'
  return { place, words: `${Math.abs(shown).toFixed(2)} points ${place}` }
}

/** When trading starts, for a portfolio that hasn't yet. The first figures arrive only that evening. */
export function startWords(startsOn: string, now = new Date()): string {
  const current = today(now)
  if (startsOn === current) return 'today'
  return `${startsOn < current ? '' : 'on '}${longDayName(startsOn, now)}`
}

/** How far a price has come from the stop (0) to the sell price (1), or null if there is no such range. */
export function between(price: number, stop: number | null, sell: number | null): number | null {
  if (stop == null || sell == null || sell <= stop) return null
  return Math.min(1, Math.max(0, (price - stop) / (sell - stop)))
}

const isSale = (order: Pick<Order, 'side'>) => order.side === 'SELL'

/** "Buy NDAQ at $113.50 or less" */
export const orderTitle = (order: Pick<Order, 'side' | 'ticker' | 'price' | 'currency'>) =>
  `${isSale(order) ? 'Sell' : 'Buy'} ${order.ticker} at ${money(order.price, order.currency)} or ${isSale(order) ? 'more' : 'less'}`

/** How far the stock has to move from its last close before an order can fill, in percent. 0 if it is there already. */
export function gapTo(order: Pick<Order, 'side' | 'price' | 'last_price'>): number | null {
  if (!order.last_price) return null
  const gap = (order.price / order.last_price - 1) * 100
  return isSale(order) ? Math.max(0, gap) : Math.min(0, gap)
}
export function gapWords(order: Pick<Order, 'side' | 'price' | 'last_price'>): string {
  const gap = gapTo(order)
  if (gap == null) return ''
  const shown = settled(gap)
  if (shown) return `Has to ${shown < 0 ? 'fall' : 'rise'} ${gain(Math.abs(shown)).slice(1)}`
  return isSale(order) ? 'Already high enough' : 'Already low enough'
}

/** The orders still waiting, nearest to their price first, and the ones that came to nothing, newest first. */
export function sortOrders(orders: Order[]) {
  const reach = (order: Order) => Math.abs(gapTo(order) ?? Infinity)
  const ended = (order: Order) => order.closed_on ?? order.placed ?? ''
  return {
    waiting: orders.filter(({ status }) => status === 'WAITING').sort((a, b) => reach(a) - reach(b) || a.ticker.localeCompare(b.ticker)),
    unfilled: orders
      .filter(({ status }) => status !== 'WAITING' && status !== 'FILLED')
      .sort((a, b) => ended(b).localeCompare(ended(a)) || a.ticker.localeCompare(b.ticker)),
  }
}

/** The picture of where the money is: stocks by size, then cash. Cash is what the summary says, so the parts make 100. */
export const bySize = (holdings: Holding[]) => holdings.toSorted((a, b) => b.weight_pct - a.weight_pct || a.ticker.localeCompare(b.ticker))
export const holdingKey = ({ exchange, ticker }: Pick<Holding, 'exchange' | 'ticker'>) => `${exchange}:${ticker}`

export interface Count {
  yea: number
  nay: number
  needs: number | null
  passed: boolean
}
/** One chamber's count on a motion, or null if it never voted. */
export function readCount(value: unknown): Count | null {
  const { yea, nay, needs, passed } = fields(value)
  return number(yea) == null || number(nay) == null
    ? null
    : { yea: number(yea)!, nay: number(nay)!, needs: number(needs), passed: passed === true }
}

/** The rules in five short lines, with the numbers from portfolios.data.rules. */
export function ruleLines(rules: unknown, market: string, cash: string): string[] {
  const data = fields(rules)
  const sizes = Object.entries(fields(data.size_pct))
    .map(([from, size]) => ({ from: Number(from), size: number(size) }))
    .filter((step): step is { from: number; size: number } => Number.isFinite(step.from) && step.size != null)
    .sort((a, b) => b.from - a.from)
  const steps = sizes.map(({ from, size }, i) =>
    i === 0 ? `${size}% of the portfolio from a score of ${from}` : i < sizes.length - 1 ? `${size}% from ${from}` : `${size}% below that`,
  )
  const [wait, most, sector] = [data.buy_days, data.max_position_pct, data.max_sector_pct].map(number)
  const list = steps.length > 1 ? `${steps.slice(0, -1).join(', ')} and ${steps.at(-1)}` : steps[0]
  const caps = most != null && sector != null ? ` No stock goes above ${most}% when it’s bought, and no sector above ${sector}%.` : ''
  return [
    `A buy order fills at the open if the stock opens at or below its price, or at its price if the stock falls to it later in the day. If neither happens${wait ? ` in ${wait} trading days` : ''}, it lapses.`,
    'A stock is sold at its sell price, at its stop, at the close of its last day, or when Congress votes to sell it.',
    `How much it buys depends on the Chief Justice’s conviction score${list ? `: ${list}` : ''}.${caps}`,
    `The ${market} line is the same ${cash} in an ${market} fund, bought at the open of the first trading day. Dividends count on both sides.`,
    'It’s pretend money, with no fees, spreads or taxes, and it isn’t advice.',
  ]
}

/** A recorded note as a sentence: "the Senate moved the price" gives "The Senate moved the price." */
export function sentence(note: unknown): string {
  const words = text(note)
  return words && `${words[0].toUpperCase()}${words.slice(1)}${/[.!?]$/.test(words) ? '' : '.'}`
}
