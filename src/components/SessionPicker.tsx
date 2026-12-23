import { sessionLabel } from '../lib/format.ts'
import type { SessionSummary } from '../lib/types.ts'

interface Props {
  sessions: SessionSummary[]
  selected: string
  onSelect: (sessionId: string) => void
}

export function SessionPicker({ sessions, selected, onSelect }: Props) {
  const groups = [
    ['Sessions', sessions.filter((session) => !session.dry_run)],
    ['Test data', sessions.filter((session) => session.dry_run)],
  ] as const
  return (
    <label className="picker">
      <span className="visually-hidden">Session</span>
      <select value={selected} onChange={(event) => onSelect(event.target.value)}>
        {!sessions.some((session) => session.id === selected) && <option value={selected}>Not available</option>}
        {groups.map(
          ([name, some]) =>
            some.length > 0 && (
              <optgroup label={name} key={name}>
                {some.map((session) => (
                  <option key={session.id} value={session.id}>
                    {sessionLabel(session)}
                  </option>
                ))}
              </optgroup>
            ),
        )}
      </select>
    </label>
  )
}
