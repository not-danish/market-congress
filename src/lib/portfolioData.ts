import { readAll, supabase } from './data.ts'
import type { Traded } from './portfolio.ts'
import type { Holding, Motion, Order, Portfolio, PortfolioDay, Sale, Trade } from './types.ts'

export interface PortfolioRecord {
  portfolio: Portfolio
  days: PortfolioDay[]
  holdings: Holding[]
  orders: Order[]
  trades: Trade[]
  sold: Sale[]
  motions: Motion[]
}

const ID = 'main'

/** Every row of one of the portfolio's tables. The columns to sort by must tell any two rows apart, or pages could overlap. */
const rows = <T>(table: string, columns: string, ...order: [column: string, ascending: boolean][]) =>
  readAll<T>((from, to) => {
    let query = supabase.from(table).select(columns, { count: 'exact' }).eq('portfolio_id', ID)
    for (const [column, ascending] of order) query = query.order(column, { ascending })
    return query.range(from, to)
  })

/** The portfolio and everything on its page, or null if its row isn't there. */
export async function loadPortfolio(): Promise<PortfolioRecord | null> {
  const [portfolio, days, holdings, orders, trades, sold, motions] = await Promise.all([
    supabase.from('portfolios').select('currency,starting_cash,starts_on,as_of,summary,data').eq('id', ID).maybeSingle(),
    rows<PortfolioDay>('portfolio_days', 'day,value,gain_pct,market_pct', ['day', true]),
    rows<Holding>(
      'portfolio_holdings',
      'ticker,exchange,name,currency,paid,price,value,weight_pct,gain,gain_pct,market_pct,sell_price,stop_price,bought_on,last_day,bill_id,thesis',
      ['weight_pct', false],
      ['ticker', true],
      ['exchange', true],
    ),
    rows<Order>(
      'portfolio_orders',
      'id,side,ticker,exchange,name,currency,price,shares,weight_pct,sell_price,stop_price,last_day,last_price,status,placed,valid_until,closed_on,note,thesis,bill_id,motion_id',
      ['placed', false],
      ['id', true],
    ),
    rows<Trade>(
      'portfolio_trades',
      'id,day,side,ticker,exchange,name,currency,shares,price,amount,why,gain,gain_pct,bill_id,motion_id',
      ['day', false],
      ['id', true],
    ),
    rows<Sale>(
      'portfolio_sold',
      'id,ticker,exchange,name,currency,paid,sold_at,bought_on,sold_on,gain_pct,market_pct,bill_id',
      ['sold_on', false],
      ['id', true],
    ),
    rows<Motion>(
      'portfolio_motions',
      'id,day,ticker,currency,title,case_for,case_against,status,house,senate,notes,evidence,votes',
      ['day', false],
      ['id', true],
    ),
  ])
  if (portfolio.error) throw new Error(portfolio.error.message)
  return portfolio.data && { portfolio: portfolio.data as Portfolio, days, holdings, orders, trades, sold, motions }
}

/** What the portfolio did with one prediction. */
export async function loadTraded(billId: string): Promise<Traded> {
  const newest = async (table: string, columns: string, ...by: string[]) => {
    let query = supabase.from(table).select(columns).eq('portfolio_id', ID).eq('bill_id', billId)
    for (const column of by) query = query.order(column, { ascending: false })
    const { data, error } = await query.limit(1).maybeSingle()
    if (error) throw new Error(error.message)
    return data ?? undefined
  }
  const [holding, sale, order] = await Promise.all([
    newest('portfolio_holdings', 'bought_on,paid,currency,gain_pct', 'bought_on'),
    newest('portfolio_sold', 'sold_on,sold_at,currency,gain_pct', 'sold_on'),
    newest('portfolio_orders', 'side,price,currency,status,note', 'placed', 'id'),
  ])
  return { holding, sale, order } as Traded
}
