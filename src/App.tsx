// ?no-inline keeps this a separate file. Vite would otherwise embed an SVG this
// small in the JS, and it would not show that assets load through the rewrite.
import logo from './assets/logo.svg?no-inline'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { LiveBanner } from './components/LiveBanner.tsx'
import { Notice } from './components/Notice.tsx'
import { SessionPicker } from './components/SessionPicker.tsx'
import { SessionView } from './components/SessionView.tsx'
import { useLiveStatus } from './hooks/useLiveStatus.ts'
import { useLoad } from './hooks/useLoad.ts'
import { useQuery } from './hooks/useQuery.ts'
import { loadMembers, loadSession, loadSessions } from './lib/data.ts'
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

  let view
  if (members.failed || sessionList.failed || record.failed) {
    view = (
      <Message>
        The record could not be loaded. Check your connection and try again.
        <button type="button" onClick={retry}>
          Try again
        </button>
      </Message>
    )
  } else if (!members.data || !sessionList.data) {
    view = <Message busy>Loading the record…</Message>
  } else if (sessions.length === 0) {
    view = <Message>No sessions have been published yet. Results appear here once a briefing is sent.</Message>
  } else if (!session) {
    view = (
      <Message>
        This session isn't in the public record. If it is still running, its results appear once the briefing is sent.
        <button type="button" onClick={() => openSession(sessions[0].id)}>
          Open the latest session
        </button>
      </Message>
    )
  } else if (!record.data) {
    view = <Message busy>Loading the session…</Message>
  } else {
    view = (
      <SessionView
        key={session.id}
        record={record.data}
        members={members.data}
        billParam={query.bill}
        roundParam={query.round}
        select={select}
      />
    )
  }

  return (
    <>
      <header>
        <div className="masthead">
          <img src={logo} alt="" width="44" height="44" />
          <div>
            <h1>Market Congress</h1>
            <p>
              An AI legislature that predicts stock moves, with 11 representatives, 5 senators, a President and a Chief
              Justice.
            </p>
          </div>
          <a href="https://sdanish.com">Back to sdanish.com</a>
        </div>
        <div className="strip">
          <Notice />
          <LiveBanner
            live={live}
            failed={liveFailed}
            sessions={sessions}
            viewing={session?.id}
            onOpen={openSession}
          />
        </div>
      </header>
      <main>
        {sessions.length > 0 && (
          <div className="session-bar">
            <SessionPicker sessions={sessions} selected={session?.id ?? query.session ?? ''} onSelect={openSession} />
            {session?.dry_run && (
              <p className="test-banner">
                <span className="test-tag">Test data</span> A trial run, not real predictions.
              </p>
            )}
          </div>
        )}
        {view}
      </main>
    </>
  )
}

function Message({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <div className="message" role="status" aria-busy={busy}>
      {children}
    </div>
  )
}
