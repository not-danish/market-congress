import type { ReactNode } from 'react'
import { sessionLabel } from '../lib/format.ts'
import { humanize, stageLabel } from '../lib/labels.ts'
import { minutesSince, STALLED_AFTER_MINUTES } from '../lib/logic.ts'
import type { LiveStatus, SessionSummary } from '../lib/types.ts'

interface Props {
  live: LiveStatus | undefined
  failed: boolean
  sessions: SessionSummary[]
  viewing: string | undefined
  onOpen: (sessionId: string) => void
}

const duration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  if (hours >= 48) return `${Math.floor(hours / 24)} days`
  if (hours >= 1) return hours === 1 ? '1 hour' : `${hours} hours`
  return `${Math.floor(minutes)} minutes`
}

export function LiveBanner({ live, failed, sessions, viewing, onOpen }: Props) {
  if (!live) {
    return (
      <p className="live" role="status">
        {failed ? 'Live status is unavailable. Trying again every minute.' : 'Checking for a live session…'}
      </p>
    )
  }

  const known = sessions.find((session) => session.id === live.session_id)
  const name = live.session_id ? sessionLabel(known ?? { id: live.session_id }) : 'The latest session'
  const age = minutesSince(live.updated_at)
  const recent = age <= STALLED_AFTER_MINUTES
  const pending = known ? null : 'Results appear here once the briefing is sent.'

  let state = 'idle'
  let title = humanize(live.status)
  let body: ReactNode
  if (live.status === 'running') {
    state = recent ? 'running' : 'stalled'
    title = recent ? 'In session' : 'May have stalled'
    body = (
      <>
        {name}. {recent ? 'Now at' : 'Last seen at'}: <strong>{stageLabel(live.stage)}</strong>.{' '}
        {!recent && `No update for ${duration(age)}. `}
        {pending}
      </>
    )
  } else if (live.status === 'complete') {
    title = 'Not in session'
    body = (
      <>
        Last session: {name}. {!known && (recent ? pending : 'Its results are not in the public record.')}
      </>
    )
  } else if (live.status === 'failed') {
    state = 'stalled'
    title = 'Session failed'
    body = (
      <>
        {name} stopped before it finished. Last stage: <strong>{stageLabel(live.stage)}</strong>.
      </>
    )
  } else if (live.status === 'test') {
    title = 'Test run'
    body = (
      <>
        The latest run is a test, not a real session. Stage: <strong>{stageLabel(live.stage)}</strong>.
      </>
    )
  } else {
    body = (
      <>
        {name}. Stage: <strong>{stageLabel(live.stage)}</strong>.
      </>
    )
  }

  return (
    <div className="live" data-state={state} role="status">
      <b className="live-title">{title}</b>
      <span>{body}</span>
      {known && known.id !== viewing && (
        <button type="button" className="text-button" onClick={() => onOpen(known.id)}>
          Open this session
        </button>
      )}
    </div>
  )
}
