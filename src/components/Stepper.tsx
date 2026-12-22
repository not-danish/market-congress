import { useEffect, useState } from 'react'
import { roundLabel } from '../lib/labels.ts'

const STEP_MS = 2600

interface Props {
  rounds: string[]
  selected: string
  onSelect: (round: string) => void
}

export function Stepper({ rounds, selected, onSelect }: Props) {
  const [playing, setPlaying] = useState(false)
  const index = rounds.indexOf(selected)
  const last = index === rounds.length - 1

  useEffect(() => {
    if (!playing) return
    if (last) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => onSelect(rounds[index + 1]), STEP_MS)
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
    <div className="stepper" role="group" aria-label="Rounds">
      <div className="stepper-controls">
        <button type="button" onClick={() => go(rounds[index - 1])} disabled={index <= 0}>
          Back
        </button>
        <button type="button" className="play" onClick={togglePlay} disabled={rounds.length < 2}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" onClick={() => go(rounds[index + 1])} disabled={last}>
          Next
        </button>
        <span className="step-count">
          <span className="visually-hidden">Round </span>
          {index + 1} of {rounds.length}
        </span>
      </div>
      <ol>
        {rounds.map((round, i) => (
          <li key={round} data-done={i < index || undefined}>
            <button
              type="button"
              aria-current={round === selected ? 'step' : undefined}
              aria-label={`${i + 1}. ${roundLabel(round)}`}
              data-round={round}
              onClick={() => go(round)}
            >
              <span className="step-number">{i + 1}</span>
              <span className="step-name">{roundLabel(round)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
