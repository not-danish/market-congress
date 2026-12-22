import { sessionLabel } from '../lib/format.ts'
import type { SessionSummary } from '../lib/types.ts'

interface Props {
  sessions: SessionSummary[]
  selected: string
  onSelect: (sessionId: string) => void
}

export function SessionPicker({ sessions, selected, onSelect }: Props) {
  const real = sessions.filter((session) => !session.dry_run)
  const tests = sessions.filter((session) => session.dry_run)
  return (
    <label className="picker">
      <span>Session</span>
      <select value={selected} onChange={(event) => onSelect(event.target.value)}>
        {!sessions.some((session) => session.id === selected) && <option value={selected}>Not available</option>}
        {real.length > 0 && (
          <optgroup label="Sessions">
            {real.map((session) => (
              <option key={session.id} value={session.id}>
                {sessionLabel(session)}
              </option>
            ))}
          </optgroup>
        )}
        {tests.length > 0 && (
          <optgroup label="Test data">
            {tests.map((session) => (
              <option key={session.id} value={session.id}>
                Test: {sessionLabel(session)}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  )
}
