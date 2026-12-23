import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react'
import { prefersStill } from '../hooks/useReveal.ts'
import { coverage, emojiOf, nameOf } from '../lib/cast.ts'
import { probability } from '../lib/format.ts'
import { roundLabel, voteLabel } from '../lib/labels.ts'
import { voteKey } from '../lib/logic.ts'
import type { Member, Vote } from '../lib/types.ts'
import { Reason } from './Reason.tsx'
import { Chip, VoteMark } from './VoteMark.tsx'

/** A member's emoji, name and what they cover. */
export function Identity({ member, heading: Name = 'b' }: { member: Member; heading?: 'b' | 'h2' }) {
  return (
    <div className="who" data-chamber={member.chamber}>
      <span aria-hidden="true">{emojiOf(member)}</span>
      <Name id={Name === 'h2' ? 'profile-title' : undefined}>{nameOf(member)}</Name>
      <small>{coverage(member)}</small>
    </div>
  )
}

interface Props {
  member: Member
  vote: Vote | undefined
  /** This member's votes in every round of the bill, in order. */
  record: Vote[]
  round: string
  sponsored: string[]
  /** Opened by a finger, so bring the card into view. */
  tapped: boolean
  floor: RefObject<HTMLDivElement | null>
  onOpen: () => void
}

/** Who sits in a seat, how they voted and why. */
export function MemberCard({ member, vote, record, round, sponsored, tapped, floor, onOpen }: Props) {
  const card = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const own = card.current
    const stage = own?.parentElement
    const seat = floor.current?.querySelector(`[data-member="${CSS.escape(member.id)}"] .base`)
    if (!own || !stage || !seat || !floor.current) return
    const [outer, hall, box] = [stage, floor.current, seat].map((element) => element.getBoundingClientRect())
    const [width, height] = [own.offsetWidth, own.offsetHeight]
    const bottom = hall.bottom - outer.top
    let [left, top] = [(outer.width - width) / 2, bottom + 8]
    if (outer.width > 600) {
      // Toward the middle of the chamber, so the seats on either side stay in reach.
      const [x, y] = [box.left + box.width / 2 - outer.left, box.top + box.height / 2 - outer.top]
      const [dx, dy] = [outer.width / 2 - x, bottom - y]
      const move = Math.min(
        (width / 2 + box.width / 2 + 10) / Math.max(Math.abs(dx), 1e-6),
        (height / 2 + box.height / 2 + 10) / Math.max(Math.abs(dy), 1e-6),
      )
      left = Math.max(0, Math.min(outer.width - width, x + dx * move - width / 2))
      top = Math.max(0, y + dy * move - height / 2)
    }
    own.style.left = `${left}px`
    own.style.top = `${top}px`
    if (tapped && outer.width <= 600) own.scrollIntoView({ block: 'nearest', behavior: prefersStill() ? 'auto' : 'smooth' })
  }, [member.id, round, tapped, floor])

  return (
    <div className="card" ref={card} data-card={member.id}>
      <Identity member={member} />
      {vote ? (
        <>
          <div className="how">
            <VoteMark vote={voteKey(vote)} />
            {vote.conviction != null && (
              <>
                <small>Conviction {vote.conviction} of 100</small>
                <i style={{ '--n': `${Math.min(100, Math.max(0, vote.conviction))}%` } as CSSProperties} />
              </>
            )}
          </div>
          <Reason vote={vote} />
        </>
      ) : (
        <p className="how">No vote in this round</p>
      )}
      <dl className="rows">
        {vote?.probability != null && (
          <div>
            <dt>Probability</dt>
            <dd>{probability(vote.probability)}</dd>
          </div>
        )}
        {record.length > (vote ? 1 : 0) && (
          <div>
            <dt>This bill</dt>
            <dd className="marks">
              {record.map((own) => {
                const words = `${roundLabel(own.round)}: ${voteLabel(voteKey(own))}`
                return (
                  <span key={own.round} title={words} data-now={own.round === round || undefined}>
                    <Chip vote={voteKey(own)} />
                    <span className="visually-hidden">{words}. </span>
                  </span>
                )
              })}
            </dd>
          </div>
        )}
        {sponsored.length > 0 && (
          <div>
            <dt>Sponsored</dt>
            <dd>{sponsored.join(', ')}</dd>
          </div>
        )}
        {member.watches && (
          <div>
            <dt>Watches</dt>
            <dd className="clip">{member.watches}</dd>
          </div>
        )}
      </dl>
      <button type="button" className="text-button" onClick={onOpen}>
        Full profile
      </button>
    </div>
  )
}
