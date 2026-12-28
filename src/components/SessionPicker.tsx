import { sessionLabel } from '../lib/format.ts'
import type { SessionSummary } from '../lib/types.ts'

interface Props {
  sessions: SessionSummary[]
  selected: string
  onSelect: (sessionId: string) => void
}

export function SessionPicker({ sessions, selected, onSelect }: Props) {
  return (
    <label className="picker">
      <span className="visually-hidden">Session</span>
      <select value={selected} onChange={(event) => onSelect(event.target.value)}>
        {!sessions.some((session) => session.id === selected) && <option value={selected}>Not available</option>}
        {sessions.map((session) => (
          <option key={session.id} value={session.id}>
            {sessionLabel(session)}
            {session.dry_run && ', test data'}
          </option>
        ))}
      </select>
    </label>
  )
}
