import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { LiveBanner } from './components/LiveBanner.tsx'
import { Logo } from './components/Logo.tsx'
import { Notice } from './components/Notice.tsx'
import { SessionPicker } from './components/SessionPicker.tsx'
import { SessionView } from './components/SessionView.tsx'
import { useLiveStatus } from './hooks/useLiveStatus.ts'
import { useLoad } from './hooks/useLoad.ts'
import { useQuery } from './hooks/useQuery.ts'
import { loadMembers, loadSession, loadSessions } from './lib/data.ts'
import { targetDays } from './lib/format.ts'
import { sortSessions } from './lib/logic.ts'

export default function App() {
  const query = useQuery()
  const members = useLoad('members', loadMembers)
  const sessionList = useLoad('sessions', loadSessions)
  const { live, failed: liveFailed } = useLiveStatus()

  // A change in the live status can mean a session has just become public.
  const { reload: reloadSessions } = sessionList
  const seen = useRef<string>(undefined)
  useEffect(() => {
    if (seen.current && live && seen.current !== live.updated_at) reloadSessions()
    seen.current = live?.updated_at
  }, [live, reloadSessions])

  const sessions = useMemo(() => sortSessions(sessionList.data ?? []), [sessionList.data])
  const session = query.session ? sessions.find(({ id }) => id === query.session) : sessions[0]
  const record = useLoad(session?.id ?? null, () => loadSession(session!.id))

  const { select } = query
  const openSession = (id: string) => select({ session: id }, 'push')
  const retry = () => [members, sessionList, record].forEach((source) => source.failed && source.reload())

  const days = session ? targetDays(session.targets) : []
  const head = (
    <div className="head">
      <h1>
        {days === null ? 'Today’s predictions' : days.length === 0 ? 'Predictions' : 'Predictions for '}
        {days?.map((day, i) => (
          <span key={day}>
            {i > 0 && ' and '}
            {day}
          </span>
        ))}
      </h1>
      {sessions.length > 0 && (
        <SessionPicker sessions={sessions} selected={session?.id ?? query.session ?? ''} onSelect={openSession} />
      )}
      {session?.dry_run && <span className="tag">Test data</span>}
    </div>
  )

  let problem: ReactNode
  if (members.failed || sessionList.failed || record.failed) {
    problem = (
      <Message>
        The record could not be loaded. Check your connection and try again.
        <button type="button" onClick={retry}>
          Try again
        </button>
      </Message>
    )
  } else if (!members.data || !sessionList.data) {
    problem = <Message busy>Loading the record…</Message>
  } else if (sessions.length === 0) {
    problem = <Message>No sessions have been published yet. Results appear here once a briefing is sent.</Message>
  } else if (!session) {
    problem = (
      <Message>
        This session isn’t in the public record. If it is still running, its results appear once the briefing is sent.
        <button type="button" onClick={() => openSession(sessions[0].id)}>
          Open the latest session
        </button>
      </Message>
    )
  } else if (!record.data) {
    problem = <Message busy>Loading the session…</Message>
  }

  return (
    // The pattern for "wants a change" is drawn in Chamber. Set here, the reference is to this page, not to the CSS file.
    <div className="site" style={{ '--stripe': 'url(#stripe)' } as CSSProperties}>
      <header className="wrap bar">
        <span className="brand">
          <Logo />
          Market Congress
        </span>
        <Notice />
        <LiveBanner live={live} failed={liveFailed} sessions={sessions} viewing={session?.id} onOpen={openSession} />
      </header>
      {session && members.data && record.data && !problem ? (
        <SessionView
          key={session.id}
          record={record.data}
          members={members.data}
          billParam={query.bill}
          roundParam={query.round}
          select={select}
          head={head}
        />
      ) : (
        <main className="wrap cols">
          <div className="side">{head}</div>
          <div className="view">{problem}</div>
        </main>
      )}
      <footer className="wrap">
        <p className="foot">
          <span>
            An AI legislature that predicts stock moves: 11 representatives, 5 senators, a President and a Chief Justice.
          </span>
          <a href="https://sdanish.com">Back to sdanish.com</a>
        </p>
      </footer>
    </div>
  )
}

function Message({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <div className="message" role="status" aria-busy={busy}>
      {children}
    </div>
  )
}
