import { createClient } from '@supabase/supabase-js'
import type { Bill, LiveStatus, Member, Session, SessionSummary, Vote } from './types.ts'

// The publishable key is meant for browsers. Row-level security decides what it
// can read, and this site only ever reads.
export const supabase = createClient(
  'https://nzpqawdhqjavnnvlzqqz.supabase.co',
  'sb_publishable_k5YRGhsZVUL2ZJkh6647tA_zIxfJ7kh',
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
)

const PAGE = 1000

interface Page {
  data: unknown[] | null
  error: { message: string } | null
  count: number | null
}

/** Reads every row, a page at a time, because the API caps each response. */
export async function readAll<T>(page: (from: number, to: number) => PromiseLike<Page>): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error, count } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...((data ?? []) as T[]))
    if (!data?.length || rows.length >= (count ?? 0)) return rows
  }
}

export const loadMembers = () =>
  readAll<Member>((from, to) =>
    supabase
      .from('members')
      .select('id,chamber,title,lens,watches,bias,sort_order', { count: 'exact' })
      .order('sort_order')
      .order('id')
      .range(from, to),
  )

export const loadSessions = () =>
  readAll<SessionSummary>((from, to) =>
    supabase
      .from('sessions')
      .select('id,mode,created_at,targets,dry_run', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  )

export interface SessionRecord {
  session: Session
  bills: Bill[]
  votes: Vote[]
}

export async function loadSession(id: string): Promise<SessionRecord> {
  const [session, bills, votes] = await Promise.all([
    supabase.from('sessions').select('id,mode,created_at,targets,dry_run,data').eq('id', id).single(),
    readAll<Bill>((from, to) =>
      supabase
        .from('bills')
        .select(
          'id,session_id,ticker,name,exchange,list,direction,sponsor,status,published,conviction,probability,data',
          { count: 'exact' },
        )
        .eq('session_id', id)
        .order('id')
        .range(from, to),
    ),
    // votes has no session_id, so the filter goes through the bill.
    readAll<Vote>((from, to) =>
      supabase
        .from('votes')
        .select('bill_id,round,member_id,vote,conviction,probability,reason,data,bills!inner(session_id)', {
          count: 'exact',
        })
        .eq('bills.session_id', id)
        .order('bill_id')
        .order('round')
        .order('member_id')
        .range(from, to),
    ),
  ])
  if (session.error) throw new Error(session.error.message)
  return { session: session.data as Session, bills, votes }
}

// live_status.message is left out on purpose: it can name picks.
export async function loadLiveStatus(): Promise<LiveStatus> {
  const { data, error } = await supabase
    .from('live_status')
    .select('status,session_id,stage,updated_at')
    .eq('id', 1)
    .single()
  if (error) throw new Error(error.message)
  return data as LiveStatus
}

let watchers = 0

/** Calls back whenever the live_status row changes. Returns an unsubscribe function. */
export function watchLiveStatus(onChange: () => void): () => void {
  const channel = supabase
    // Each watcher needs its own channel name: a name still in use can't be subscribed to again.
    .channel(`live_status_${++watchers}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'live_status' }, onChange)
    .subscribe()
  return () => void supabase.removeChannel(channel)
}
