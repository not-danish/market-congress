import { readAll, supabase } from './data.ts'
import type { Holding, Motion, Order, Portfolio, PortfolioDay, Sale } from './types.ts'

export interface PortfolioRecord {
  portfolio: Portfolio
  days: PortfolioDay[]
  holdings: Holding[]
  orders: Order[]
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
  const [portfolio, days, holdings, orders, sold, motions] = await Promise.all([
    supabase
      .from('portfolios')
      .select('id,currency,starting_cash,starts_on,as_of,session_id,summary,data')
      .eq('id', ID)
      .maybeSingle(),
    rows<PortfolioDay>('portfolio_days', 'day,gain_pct,market_pct', ['day', true]),
    rows<Holding>(
      'portfolio_holdings',
      'ticker,exchange,name,sector_group,currency,shares,paid,price,price_day,value,weight_pct,gain,gain_pct,market_pct,sell_price,stop_price,bought_on,last_day,days_left,conviction,expected_pct,bill_id,thesis,data',
      ['weight_pct', false],
      ['ticker', true],
      ['exchange', true],
    ),
    rows<Order>(
      'portfolio_orders',
      'id,side,ticker,exchange,name,currency,price,shares,weight_pct,sell_price,stop_price,last_day,last_price,status,placed,valid_from,valid_until,closed_on,note,conviction,expected_pct,thesis,bill_id,motion_id',
      ['placed', false],
      ['id', true],
    ),
    rows<Sale>(
      'portfolio_sold',
      'id,ticker,exchange,name,currency,shares,paid,sold_at,bought_on,sold_on,gain,gain_pct,market_pct,why,bill_id',
      ['sold_on', false],
      ['id', true],
    ),
    rows<Motion>(
      'portfolio_motions',
      'id,session_id,day,moved_by,currency,title,case_for,case_against,status,house,senate,notes,evidence,votes',
      ['day', false],
      ['id', true],
    ),
  ])
  if (portfolio.error) throw new Error(portfolio.error.message)
  return portfolio.data && { portfolio: portfolio.data as Portfolio, days, holdings, orders, sold, motions }
}
