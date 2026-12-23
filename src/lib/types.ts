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
