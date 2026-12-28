import { useMemo, type ReactNode } from 'react'
import { SessionPicker } from './components/SessionPicker.tsx'
import { SessionView } from './components/SessionView.tsx'
import { Message, Shell } from './components/Shell.tsx'
import { useLiveStatus } from './hooks/useLiveStatus.ts'
import { useLoad } from './hooks/useLoad.ts'
import { useQuery } from './hooks/useQuery.ts'
import { loadMembers, loadSession, loadSessions } from './lib/data.ts'
import { targetDays } from './lib/format.ts'
import { listSessions, MEMBERS } from './lib/logic.ts'

export default function App() {
  const query = useQuery()
  const members = useLoad('members', loadMembers)
  const sessionList = useLoad('sessions', loadSessions)
  // A change in the live status can mean a session has just become public.
  const live = useLiveStatus(sessionList.reload)

  const sessions = useMemo(() => listSessions(sessionList.data ?? [], query.session), [sessionList.data, query.session])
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
      <p className="quiet">
        An AI legislature, not the real Congress. Its {MEMBERS} members debate stocks after each trading day and vote on them.
      </p>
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
    <Shell page="predictions" {...live} sessions={sessions} viewing={session?.id} onOpen={openSession}>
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
    </Shell>
  )
}
