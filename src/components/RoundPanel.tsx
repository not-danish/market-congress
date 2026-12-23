import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { roundLabel, roundNote, statusLabel, voteLabel } from '../lib/labels.ts'
import { gauge, roundOutcome, tally, voteKey, type Tally } from '../lib/logic.ts'
import { statusHistory } from '../lib/parse.ts'
import type { Bill, Member, Vote } from '../lib/types.ts'
import { Chamber } from './Chamber.tsx'
import { MemberCard } from './MemberCard.tsx'
import { Chip } from './VoteMark.tsx'

const LINGER_MS = 160

interface Props {
  bill: Bill
  bills: Bill[]
  members: Member[]
  chamberOf: (memberId: string) => string | undefined
  votes: Vote[]
  rounds: string[]
  round: string
  onOpenMember: (memberId: string) => void
}

const seatId = (target: EventTarget) => (target as Element).closest<HTMLElement>('[data-member]')?.dataset.member
const inCard = (target: EventTarget) => Boolean((target as Element).closest('.card'))

/** "It takes 8 in the House and 4 in the Senate to override." The House's own line says it when it votes alone. */
function threshold(tallies: Tally[], outcome: string | undefined): string {
  if (tallies.length === 1 && tallies[0].chamber === 'House') return ''
  const lines = tallies.map((result) => ({ ...gauge(result, outcome).line, chamber: result.chamber }))
  if (!lines[0]?.to) return ''
  return `It takes ${lines.map(({ needs, chamber }) => `${needs} in the ${chamber}`).join(' and ')} to ${lines[0].to}.`
}

/** The chamber in one round, with the card that opens beside a seat. */
export function RoundPanel({ bill, bills, members, chamberOf, votes, rounds, round, onOpenMember }: Props) {
  const roundKey = `${bill.id}/${round}`
  const [open, setOpen] = useState<{ id: string; at: string; tapped: boolean }>()
  const [met, setMet] = useState(false)
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pointer = useRef('')
  const stage = useRef<HTMLElement>(null)
  const floor = useRef<HTMLDivElement>(null)
  // A card belongs to one round, so it closes when the round changes.
  const active = open?.at === roundKey ? open.id : undefined

  const byRound = useMemo(() => {
    const groups = Map.groupBy(votes, (vote) => vote.round)
    return rounds.map((name) => ({
      round: name,
      votes: new Map((groups.get(name) ?? []).map((vote) => [vote.member_id, vote])),
    }))
  }, [votes, rounds])
  const upToNow = byRound.slice(0, rounds.indexOf(round) + 1)
  const roundVotes = [...upToNow.at(-1)!.votes.values()]
  const tallies = (['House', 'Senate'] as const).flatMap((chamber) => tally(round, chamber, roundVotes, chamberOf) ?? [])
  const outcome = roundOutcome(round, statusHistory(bill.data))?.status
  const first = tallies[0]?.counts[0][0]
  const result = outcome ? statusLabel(outcome) : first ? voteLabel(first) : ''
  const unseated = roundVotes.filter((vote) => !chamberOf(vote.member_id))

  const show = (id: string, tapped = false) => {
    clearTimeout(closing.current)
    setOpen({ id, at: roundKey, tapped })
    setMet(true)
  }
  const closeSoon = () => {
    clearTimeout(closing.current)
    closing.current = setTimeout(() => setOpen(undefined), LINGER_MS)
  }
  const follow = (target: EventTarget) => {
    const id = seatId(target)
    if (id) show(id)
    else if (inCard(target)) clearTimeout(closing.current)
    else closeSoon()
  }

  useEffect(() => () => clearTimeout(closing.current), [])
  useEffect(() => {
    if (!active) return
    const close = () => setOpen(undefined)
    const onKey = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && close()
    const onPress = (event: Event) => !seatId(event.target!) && !inCard(event.target!) && close()
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPress)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPress)
    }
  }, [active])

  const member = members.find(({ id }) => id === active)
  const hint = matchMedia('(hover: hover)').matches ? 'Point at a seat to see who sits there.' : 'Tap a seat to see who sits there.'
  return (
    <section
      className="stage"
      id="chamber"
      tabIndex={-1}
      aria-label={`The chamber: ${bill.ticker}, ${roundLabel(round)}`}
      ref={stage}
      onPointerOver={(event: PointerEvent) => event.pointerType !== 'touch' && follow(event.target)}
      onPointerLeave={(event: PointerEvent) => event.pointerType !== 'touch' && closeSoon()}
      onPointerDown={(event: PointerEvent) => {
        pointer.current = event.pointerType
      }}
      onKeyDown={(event: KeyboardEvent) => {
        pointer.current = event.key
      }}
      onFocus={(event: FocusEvent) => event.target.matches(':focus-visible') && follow(event.target)}
      onBlur={() => pointer.current !== 'touch' && closeSoon()}
      onClick={(event: MouseEvent) => {
        const id = seatId(event.target)
        // A finger can't hover, so a tap opens the card, and the card's button opens the profile.
        if (id && pointer.current === 'touch') show(id, true)
        else if (id) onOpenMember(id)
      }}
    >
      <Chamber
        members={members}
        rounds={upToNow}
        roundKey={roundKey}
        tallies={tallies}
        outcome={outcome}
        result={result}
        active={active}
        floor={floor}
      />
      {member && (
        <MemberCard
          key={member.id}
          member={member}
          vote={upToNow.at(-1)!.votes.get(member.id)}
          record={byRound.flatMap((each) => each.votes.get(member.id) ?? [])}
          round={round}
          sponsored={bills.filter(({ sponsor }) => sponsor === member.id).map(({ ticker }) => ticker)}
          tapped={open?.tapped ?? false}
          floor={floor}
          onOpen={() => onOpenMember(member.id)}
        />
      )}
      <div className="say">
        {tallies.map(({ chamber, counts }) => (
          <ul className="key" key={chamber} data-tally={chamber}>
            {tallies.length > 1 && <li>{chamber}</li>}
            {counts.map(([key, count]) => (
              <li key={key} data-vote={key} data-count={count}>
                <Chip vote={key} />
                {voteLabel(key)} <b>{count}</b>
              </li>
            ))}
          </ul>
        ))}
        <p className="note">{roundNote(round) || threshold(tallies, outcome) || (!met && hint)}</p>
        {unseated.length > 0 && (
          <p className="note">
            Also voting, but not on the roster:{' '}
            {unseated.map((vote) => `${vote.member_id} (${voteLabel(voteKey(vote))})`).join(', ')}.
          </p>
        )}
      </div>
      <p className="visually-hidden" role="status">
        {bill.ticker}, {roundLabel(round)}. {result}.
      </p>
    </section>
  )
}
