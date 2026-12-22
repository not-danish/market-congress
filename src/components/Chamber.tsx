import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { voteKind, voteLabel } from '../lib/labels.ts'
import { score, voteKey, type Tally } from '../lib/logic.ts'
import type { Member, Vote } from '../lib/types.ts'
import { VoteIcon } from './VoteMark.tsx'

// The floor plan, in units of a 1000 by 560 drawing.
const WIDTH = 1000
const HEIGHT = 560
const CENTRE = { x: 500, y: 500 }
const HOUSE = { radius: 410, inner: 345, outer: 475 }
const SENATE = { radius: 215, inner: 150, outer: 280 }

const bench = ({ inner, outer }: { inner: number; outer: number }) => {
  const { x, y } = CENTRE
  return (
    `M${x - outer} ${HEIGHT}V${y}A${outer} ${outer} 0 0 1 ${x + outer} ${y}V${HEIGHT}` +
    `H${x + inner}V${y}A${inner} ${inner} 0 0 0 ${x - inner} ${y}V${HEIGHT}Z`
  )
}

/** Where seat i of n sits on a semicircle, left to right. */
function position(i: number, n: number, radius: number): CSSProperties {
  const angle = n > 1 ? Math.PI * (1 - i / (n - 1)) : Math.PI / 2
  return {
    left: `${((CENTRE.x + radius * Math.cos(angle)) / WIDTH) * 100}%`,
    top: `${((CENTRE.y - radius * Math.sin(angle)) / HEIGHT) * 100}%`,
    '--turn': `${90 - (angle * 180) / Math.PI}deg`,
    '--order': i,
  } as CSSProperties
}

interface Props {
  members: Member[]
  votes: Map<string, Vote>
  house: Tally | null
  senate: Tally | null
  active: string | undefined
  onActive: (memberId: string) => void
  onOpen: (memberId: string) => void
}

export function Chamber({ members, votes, house, senate, active, onActive, onOpen }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const pointer = useRef('')
  const houseMembers = members.filter((member) => member.chamber === 'House')
  const senators = members.filter((member) => member.chamber === 'Senate')
  const apart = members.filter((member) => member.chamber !== 'House' && member.chamber !== 'Senate')

  // Tab reaches every seat; the arrow keys are a quicker way between them.
  const onKeyDown = (event: KeyboardEvent) => {
    pointer.current = ''
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const seats = [...(box.current?.querySelectorAll<HTMLButtonElement>('.seat') ?? [])]
    const from = seats.indexOf(event.target as HTMLButtonElement)
    if (!step || from < 0) return
    event.preventDefault()
    seats[(from + step + seats.length) % seats.length].focus()
  }

  const seat = (member: Member, style?: CSSProperties) => {
    const vote = votes.get(member.id)
    const key = vote && voteKey(vote)
    const kind = key ? voteKind(key) : 'none'
    return (
      <button
        key={member.id}
        type="button"
        className="seat"
        style={style}
        data-member={member.id}
        data-chamber={member.chamber}
        data-kind={kind}
        data-active={member.id === active || undefined}
        aria-label={`${member.title}: ${key ? voteLabel(key) : 'no vote in this round'}`}
        onPointerEnter={(event) => event.pointerType === 'mouse' && onActive(member.id)}
        onPointerDown={(event) => {
          pointer.current = event.pointerType
        }}
        onFocus={() => onActive(member.id)}
        // A finger can't hover, so a tap shows the vote and the panel below
        // has the button that opens the profile.
        onClick={() => (pointer.current === 'touch' ? onActive(member.id) : onOpen(member.id))}
      >
        <span className="desk" />
        <VoteIcon kind={kind} />
      </button>
    )
  }

  const totals = [house, senate].map(
    (result) => score(result) ?? (result?.needed && `${result.needed.count}/${result.needed.of}`),
  )
  return (
    <div className="chamber" ref={box} onKeyDown={onKeyDown} role="group" aria-label="Seats in the chamber">
      <div className="floor">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          <path className="bench-house" d={bench(HOUSE)} />
          <path className="bench-senate" d={bench(SENATE)} />
        </svg>
        <span className="bench-name" style={{ top: '33.5%' }} aria-hidden="true">
          House
        </span>
        <span className="bench-name" style={{ top: '71%' }} aria-hidden="true">
          Senate
        </span>
        <p className="floor-score" aria-hidden="true">
          {totals.filter(Boolean).map((total, i) => (
            <span key={i}>{total}</span>
          ))}
        </p>
        {houseMembers.map((member, i) => seat(member, position(i, houseMembers.length, HOUSE.radius)))}
        {senators.map((member, i) => seat(member, position(i, senators.length, SENATE.radius)))}
      </div>
      <ul className="apart">
        {apart.map((member) => {
          const vote = votes.get(member.id)
          return (
            <li key={member.id}>
              {seat(member)}
              <span>
                {member.title.replace(/\s*\(.*\)$/, '')}
                <small>{vote ? voteLabel(voteKey(vote)) : 'No vote in this round'}</small>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
