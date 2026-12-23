import { useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { useReveal } from '../hooks/useReveal.ts'
import { nameOf } from '../lib/cast.ts'
import { voteKind, voteLabel, type VoteKind } from '../lib/labels.ts'
import { gauge, score, voteKey, type Chamber as ChamberName, type Tally } from '../lib/logic.ts'
import { desk } from '../lib/shapes.ts'
import type { Member, Vote } from '../lib/types.ts'
import { VoteIcon } from './VoteMark.tsx'

// The floor plan, in units of a drawing 1000 wide, with both rings centred on (500, 490).
const RINGS: Record<ChamberName, { outer: number; inner: number; gap: number; line: [from: number, length: number] }> = {
  House: { outer: 480, inner: 366, gap: 8, line: [352, 144] },
  Senate: { outer: 328, inner: 214, gap: 9, line: [200, 142] },
}
const BENCHES = ['House', 'Senate'] as const

const carpet = (chamber: ChamberName) => {
  const [o, i] = [RINGS[chamber].outer + 9, RINGS[chamber].inner - 9]
  return `M${500 - o} 500V490A${o} ${o} 0 0 1 ${500 + o} 490V500H${500 + i}V490A${i} ${i} 0 0 0 ${500 - i} 490V500Z`
}

// Which side a vote sits on: support on the left, opposition on the right.
const SIDES: Partial<Record<VoteKind, number>> = {
  for: 0,
  rank1: 0,
  change: 1,
  rank2: 1,
  rank3: 2,
  void: 3,
  present: 4,
  against: 6,
}
const side = (vote: Vote | undefined) => (vote ? (SIDES[voteKind(voteKey(vote))] ?? 5) : 5)

export interface RoundVotes {
  round: string
  votes: Map<string, Vote>
}

interface Props {
  members: Member[]
  /** Every round the bill had up to the open one, which is last. */
  rounds: RoundVotes[]
  /** Changes with the bill and the round, and calls the vote again. */
  roundKey: string
  tallies: Tally[]
  outcome: string | undefined
  result: string
  active: string | undefined
  floor: RefObject<HTMLDivElement | null>
}

/** The seat map. A vote swings the seats to their side, then lights them one by one while the count climbs. */
export function Chamber({ members, rounds, roundKey, tallies, outcome, result, active, floor }: Props) {
  const votes = rounds.at(-1)?.votes ?? new Map<string, Vote>()
  const [tabStops, setTabStops] = useState<Partial<Record<ChamberName, string>>>({})
  const lone = members.filter(({ chamber }) => !BENCHES.some((bench) => bench === chamber))
  const both = tallies.length > 1

  // A chamber that isn't voting stays as its own last vote left it.
  const benches = BENCHES.map((chamber) => {
    const own = members.filter((member) => member.chamber === chamber)
    const last = rounds.findLast((round) => own.some(({ id }) => round.votes.has(id)))?.votes
    return { chamber, seats: last ? own.toSorted((a, b) => side(last.get(a.id)) - side(last.get(b.id))) : own }
  })

  const moments = [
    ...benches.flatMap(({ chamber, seats }) =>
      seats.flatMap(({ id }, slot) =>
        votes.has(id) ? [{ id, at: 230 + (chamber === 'Senate' && both ? 430 : 0) + slot * 46 }] : [],
      ),
    ),
    ...lone.flatMap(({ id }) => (votes.has(id) ? [{ id, at: 420 }] : [])),
  ].sort((a, b) => a.at - b.at)
  const end = (moments.at(-1)?.at ?? 0) + 120
  const passed = useReveal(roundKey, [...moments.map(({ at }) => at), end])
  const lit = new Set(moments.slice(0, passed).map(({ id }) => id))
  const done = passed > moments.length

  const totals = tallies.map((tally) => {
    const { of, counts, line } = gauge(tally, outcome)
    const shown = members.filter(({ id, chamber }) => chamber === tally.chamber && lit.has(id))
    const yes = shown.filter(({ id }) => counts(voteKey(votes.get(id)!))).length
    const versus = tally.needed?.key === 'YEA' && (done ? score(tally) : `${yes}–${shown.length - yes}`)
    return { chamber: tally.chamber, of, line, met: line && yes >= line.needs, text: versus || `${yes}/${of}` }
  })

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    const from = (event.target as Element).closest<HTMLElement>('.seat')
    const bench = benches.find(({ chamber }) => chamber === from?.dataset.chamber)
    if (!step || !from || !bench) return
    event.preventDefault()
    const { chamber, seats } = bench
    const at = seats.findIndex(({ id }) => id === from.dataset.member)
    const { id } = seats[(at + step + seats.length) % seats.length]
    setTabStops({ ...tabStops, [chamber]: id })
    floor.current?.querySelector<HTMLElement>(`[data-member="${CSS.escape(id)}"]`)?.focus()
  }

  const seat = (member: Member, shape: ReturnType<typeof desk>, tabStop: boolean, style?: CSSProperties) => {
    const vote = votes.get(member.id)
    const key = vote && voteKey(vote)
    const kind = key ? voteKind(key) : 'none'
    const { width, height, path } = shape
    return (
      <button
        key={member.id}
        type="button"
        className="seat"
        style={style}
        tabIndex={tabStop ? 0 : -1}
        data-member={member.id}
        data-chamber={member.chamber}
        data-kind={kind}
        data-lit={lit.has(member.id) || undefined}
        data-active={member.id === active || undefined}
        aria-label={`${nameOf(member)}, ${member.title}: ${key ? voteLabel(key) : 'no vote in this round'}`}
      >
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <g className="desk">
            <path className="base" d={path} />
            <path className="lamp" d={path} />
            <g className="upright">
              <VoteIcon kind={kind} x={width / 2 - 29} y={28} width={58} height={58} strokeWidth={2.6} />
            </g>
          </g>
        </svg>
      </button>
    )
  }

  return (
    <div className="chamber">
      <div className="floor" ref={floor} role="group" aria-label="Seats in the chamber" onKeyDown={onKeyDown}>
        <svg viewBox="0 0 1000 502" aria-hidden="true">
          <defs>
            <pattern id="stripe" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect className="stripe-a" width="26" height="26" />
              <rect className="stripe-b" width="13" height="26" />
            </pattern>
          </defs>
          {BENCHES.map((chamber) => (
            <path key={chamber} className="carpet" data-chamber={chamber} d={carpet(chamber)} />
          ))}
        </svg>
        <span className="bench-name" style={{ left: '7.7%' }} aria-hidden="true">
          House
        </span>
        <span className="bench-name" style={{ left: '22.9%' }} aria-hidden="true">
          Senate
        </span>
        {benches.map(({ chamber, seats }) => {
          const { outer, inner, gap } = RINGS[chamber]
          const shape = desk(seats.length, outer, inner, gap)
          const size = { '--R': outer, '--w': shape.width, '--h': shape.height }
          const stop = tabStops[chamber] ?? seats[0]?.id
          // Kept in the members' own order, so a seat that moves keeps its place in the page and can slide.
          return members
            .filter((member) => member.chamber === chamber)
            .map((member) => {
              const slot = seats.indexOf(member)
              const turn = { '--a': `${-90 + ((slot + 0.5) * 180) / seats.length}deg`, '--d': `${slot * 18}ms` }
              return seat(member, shape, member.id === stop, { ...size, ...turn } as CSSProperties)
            })
        })}
        {BENCHES.map((chamber) => {
          const total = totals.find((candidate) => candidate.chamber === chamber)
          const [from, length] = RINGS[chamber].line
          return (
            <Line key={chamber} chamber={chamber} from={from} length={length} met={total?.met} of={total?.of} line={total?.line} />
          )
        })}
        <div className="well">
          {lone
            .filter(({ id }) => votes.has(id))
            .map((member) => seat(member, desk(11, RINGS.House.outer, RINGS.House.inner, 8), true))}
          <div className="score" data-two={both || undefined} aria-hidden="true">
            {totals.map(({ chamber, text }) => (
              <span key={chamber}>
                {both && <small>{chamber}</small>}
                <b data-score={chamber}>{text}</b>
              </span>
            ))}
          </div>
          <Result text={result} shown={done} hidden />
        </div>
      </div>
      <Result text={result} shown={done} />
    </div>
  )
}

/** The round's result, once every seat has voted. Wide screens show the copy inside the half circle, phones the one below. */
function Result({ text, shown, hidden }: { text: string; shown: boolean; hidden?: boolean }) {
  return (
    <p className="result" data-shown={shown || undefined} aria-hidden={hidden}>
      {text}
    </p>
  )
}

interface LineProps {
  chamber: ChamberName
  from: number
  length: number
  met: boolean | undefined
  of: number | undefined
  line: { needs: number; to: string } | undefined
}

/** Where a vote has to get to. The Senate's has no room for words, so the note under the chamber gives its number. */
function Line({ chamber, from, length, met, of, line }: LineProps) {
  const style = { '--from': from, '--len': length, '--a': line && of ? `${-90 + (line.needs * 180) / of}deg` : undefined }
  return (
    <div className="line" data-shown={Boolean(line) || undefined} data-met={met || undefined} style={style as CSSProperties} aria-hidden="true">
      {chamber === 'House' && line && (
        <span data-two={line.to === 'override' || undefined}>
          {line.needs} to {line.to === 'override' && <br />}
          {line.to}
          <VoteIcon kind="for" />
        </span>
      )}
    </div>
  )
}
