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

/** Two or three words in the header, and a line under it only when there is something to say. */
export function LiveBanner({ live, failed, sessions, viewing, onOpen }: Props) {
  const known = sessions.find((session) => session.id === live?.session_id)
  let state = 'idle'
  let title = failed ? 'Live status unavailable' : 'Checking live status'
  let body: ReactNode

  if (live) {
    const name = live.session_id ? sessionLabel(known ?? { id: live.session_id }) : 'The latest session'
    const age = minutesSince(live.updated_at)
    const recent = age <= STALLED_AFTER_MINUTES
    const stage = <strong>{stageLabel(live.stage)}</strong>
    const pending = known ? null : 'Results appear here once the briefing is sent.'
    title = humanize(live.status)
    if (live.status === 'running' && recent) {
      state = 'running'
      title = 'In session'
      body = (
        <>
          {name}. Now at: {stage}. {pending}
        </>
      )
    } else if (live.status === 'running') {
      state = 'stalled'
      title = 'May have stalled'
      body = (
        <>
          {name}. Last seen at: {stage}. No update for {duration(age)}. {pending}
        </>
      )
    } else if (live.status === 'complete') {
      title = 'Not in session'
      // Someone with the page open hears about a session that has just finished.
      if (recent && live.session_id !== viewing) body = `${name} has finished. ${pending ?? ''}`
    } else if (live.status === 'failed') {
      state = 'stalled'
      title = 'Session failed'
      body = (
        <>
          {name} stopped before it finished. Last stage: {stage}.
        </>
      )
    } else if (live.status === 'test') {
      title = 'Test run'
      body = <>The latest run is a test, not a real session. Stage: {stage}.</>
    } else {
      body = <>Stage: {stage}.</>
    }
  }

  return (
    <>
      <span className="live" data-state={state}>
        {title}
      </span>
      <div className="live-more" role="status">
        {body && (
          <p>
            <span className="visually-hidden">{title}. </span>
            {body}{' '}
            {known && known.id !== viewing && (
              <button type="button" className="text-button" onClick={() => onOpen(known.id)}>
                Open this session
              </button>
            )}
          </p>
        )}
      </div>
    </>
  )
}
