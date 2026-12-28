export interface Member {
  id: string
  chamber: string
  title: string
  lens: string | null
  watches: string | null
  bias: string | null
  sort_order: number | null
}

export interface SessionSummary {
  id: string
  mode: string
  created_at: string
  /** Market to date, for example { TSX: '2026-12-21' }. */
  targets: unknown
  dry_run: boolean
}

export interface Session extends SessionSummary {
  data: unknown
}

export interface Bill {
  id: string
  session_id: string
  ticker: string
  name: string | null
  exchange: string | null
  list: string | null
  direction: string | null
  sponsor: string | null
  status: string
  published: boolean
  conviction: number | null
  probability: number | null
  data: unknown
}

export interface Vote {
  bill_id: string
  round: string
  member_id: string
  vote: string
  conviction: number | null
  probability: number | null
  reason: string | null
  data: unknown
}

export interface LiveStatus {
  status: string
  session_id: string | null
  stage: string | null
  updated_at: string
}

export interface Portfolio {
  currency: string
  starting_cash: number
  /** The first trading day. */
  starts_on: string
  /** The last close that is included. */
  as_of: string
  summary: unknown
  data: unknown
}

export interface PortfolioDay {
  day: string
  value: number
  /** Since the start, like the market's. */
  gain_pct: number
  market_pct: number | null
}

/** What a holding, an order, a trade and a sale have in common. */
export interface Stock {
  ticker: string
  exchange: string
  name: string | null
  /** Of every price in the row. A value, an amount or a gain in money is in the portfolio's own currency. */
  currency: string
  bill_id: string | null
}

export interface Holding extends Stock {
  paid: number
  price: number
  value: number
  weight_pct: number
  gain: number
  gain_pct: number
  market_pct: number | null
  sell_price: number | null
  stop_price: number | null
  bought_on: string | null
  last_day: string | null
  thesis: string | null
}

export interface Order extends Stock {
  id: string
  side: string
  shares: number
  /** The most it will pay, or the least it will take. */
  price: number
  weight_pct: number | null
  sell_price: number | null
  stop_price: number | null
  last_day: string | null
  last_price: number | null
  status: string
  placed: string | null
  valid_until: string | null
  closed_on: string | null
  note: string | null
  thesis: string | null
  motion_id: string | null
}

/** One purchase or sale, as it happened. */
export interface Trade extends Stock {
  id: string
  day: string
  side: string
  shares: number
  price: number
  amount: number
  why: string | null
  gain: number | null
  gain_pct: number | null
  motion_id: string | null
}

/** A holding that was sold in full, from the first day to the last. */
export interface Sale extends Stock {
  id: string
  paid: number
  sold_at: number
  bought_on: string
  sold_on: string
  gain_pct: number
  market_pct: number | null
}

export interface Motion {
  id: string
  day: string
  ticker: string | null
  currency: string | null
  title: string
  case_for: string | null
  case_against: string | null
  status: string
  house: unknown
  senate: unknown
  notes: unknown
  evidence: unknown
  votes: unknown
}
