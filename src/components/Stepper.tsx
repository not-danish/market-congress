import { useEffect, useState, type CSSProperties } from 'react'
import { roundLabel } from '../lib/labels.ts'

const STEP_MS = 2800

interface Props {
  rounds: string[]
  selected: string
  onSelect: (round: string) => void
}

/** The rounds a bill went through, with a play button. Give it the bill as its key, so a new bill starts paused. */
export function Stepper({ rounds, selected, onSelect }: Props) {
  const [playing, setPlaying] = useState(false)
  const index = rounds.indexOf(selected)
  const last = index === rounds.length - 1

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => (last ? setPlaying(false) : onSelect(rounds[index + 1])), STEP_MS)
    return () => clearTimeout(timer)
  }, [playing, index, last, rounds, onSelect])

  const go = (round: string) => {
    setPlaying(false)
    onSelect(round)
  }
  const togglePlay = () => {
    if (!playing && last) onSelect(rounds[0])
    setPlaying(!playing)
  }

  return (
    <div
      className="rounds"
      role="group"
      aria-label="Rounds"
      data-playing={playing || undefined}
      style={{ '--beat': `${STEP_MS}ms` } as CSSProperties}
    >
      <button type="button" className="go back" aria-label="Previous round" onClick={() => go(rounds[index - 1])} disabled={index <= 0}>
        <Shape d="M13 4 6 10l7 6z" />
      </button>
      <button
        type="button"
        className="go play"
        aria-label={playing ? 'Pause' : 'Play all rounds'}
        onClick={togglePlay}
        disabled={rounds.length < 2}
      >
        <Shape d={playing ? 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z' : 'M6 3.5 16.5 10 6 16.5z'} />
      </button>
      <button type="button" className="go next" aria-label="Next round" onClick={() => go(rounds[index + 1])} disabled={last}>
        <Shape d="m7 4 7 6-7 6z" />
      </button>
      <ol className="steps">
        {rounds.map((round, i) => (
          <li key={round} data-done={i < index || undefined}>
            <button
              type="button"
              aria-current={round === selected ? 'step' : undefined}
              aria-label={`${i + 1}. ${roundLabel(round)}`}
              data-round={round}
              onClick={() => go(round)}
            >
              <i />
              <span>{roundLabel(round)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Shape({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
