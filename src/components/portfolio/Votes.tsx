import { useMemo, useState } from 'react'
import { coverage, emojiOf, nameOf, TREASURER } from '../../lib/cast.ts'
import { dayName, money } from '../../lib/format.ts'
import { humanize, motionLabel, voteLabel } from '../../lib/labels.ts'
import { readCount, sentence, type Count } from '../../lib/portfolio.ts'
import { fields, list, number, text, type Fields } from '../../lib/parse.ts'
import { digest, sentences, withoutCodes } from '../../lib/prose.ts'
import type { Member, Motion, Order, SessionSummary } from '../../lib/types.ts'
import { Exhibit, Part } from '../Panel.tsx'
import { Highlight, Points, SourceContext, SourceLinks } from '../Points.tsx'
import { Chip } from '../VoteMark.tsx'
import { BillLink, Entry, useFold } from './parts.tsx'

const MOVERS: Record<string, { name: string; emoji: string }> = {
  TREASURER,
  HOUSE: { name: 'The House', emoji: '🏛️' },
}
const FIRST = 6

const tally = (count: Count | null) => count && `${count.yea}–${count.nay}`

interface Props {
  motions: Motion[]
  members: Member[]
  /** Which motions are open. An order further up can open one too. */
  open: ReadonlySet<string>
  onToggle: (id: string) => void
}

export function Motions({ motions, members, open, onToggle }: Props) {
  const [shown, more] = useFold(motions.length, FIRST, motions.findLastIndex(({ id }) => open.has(id)) + 1)
  if (motions.length === 0) return <p>No motions have been voted on yet.</p>
  return (
    <>
      <ul className="lines">
        {motions.slice(0, shown).map((motion) => {
          const mover = MOVERS[motion.moved_by] ?? { name: humanize(motion.moved_by), emoji: '🏛️' }
          const counts = [
            ['House', tally(readCount(motion.house))],
            ['Senate', tally(readCount(motion.senate))],
          ].filter(([, count]) => count)
          return (
            <Entry
              key={motion.id}
              id={motion.id}
              open={open.has(motion.id)}
              onToggle={() => onToggle(motion.id)}
              summary={
                <>
                  <span className="say-so">
                    <b>{motion.title}</b>
                    <small>
                      <span aria-hidden="true">{mover.emoji} </span>
                      Moved by {mover.name.replace(/^The /, 'the ')} · {dayName(motion.day)}
                    </small>
                  </span>
                  <span className="outcome">
                    {motionLabel(motion.status)}
                    <small>{counts.map((pair) => pair.join(' ')).join(', ')}</small>
                  </span>
                </>
              }
            >
              <Debate motion={motion} members={members} />
            </Entry>
          )
        })}
      </ul>
      {more}
    </>
  )
}

/** Both sides of a motion, every vote on it, and the evidence they cite. */
function Debate({ motion, members }: { motion: Motion; members: Member[] }) {
  /** The source a numbered link asked for. The count tells one press from the next, even on the same number. */
  const [wanted, setWanted] = useState({ code: '', press: 0 })
  const evidence = useMemo(() => list(motion.evidence).map(fields), [motion.evidence])
  const sources = useMemo(
    () => ({
      items: evidence.map((item) => ({ code: text(item.id), name: text(item.source) || 'Source' })),
      open: (code: string) => setWanted(({ press }) => ({ code, press: press + 1 })),
    }),
    [evidence],
  )
  const votes = list(motion.votes).map(fields)
  const notes = list(motion.notes).map(sentence).filter(Boolean)
  const chamberOf = (vote: Fields) => {
    const id = text(vote.member_id)
    return members.find((member) => member.id === id)?.chamber ?? (id.startsWith('SEN') ? 'Senate' : 'House')
  }
  const against = sentences(text(motion.case_against))
  return (
    <SourceContext value={sources}>
      <Part heading="h3" title="The case for">
        <Points items={sentences(text(motion.case_for))} />
      </Part>
      <Part heading="h3" title="The case against">
        <Points items={against} empty="None was put forward." />
      </Part>
      {notes.length > 0 && (
        <div className="wide">
          <Part heading="h3" title="What happened to it">
            {notes.map((note, i) => (
              <p key={i}>{note}</p>
            ))}
          </Part>
        </div>
      )}
      {(['House', 'Senate'] as const).map((chamber) => {
        const own = votes.filter((vote) => chamberOf(vote) === chamber)
        const count = readCount(motion[chamber === 'House' ? 'house' : 'senate'])
        if (!count && own.length === 0) return null
        return (
          <div className="wide" key={chamber}>
            <Part heading="h3" title={`${chamber}${count ? ` ${tally(count)}${count.needs == null ? '' : `, ${count.needs} needed to pass`}` : ''}`}>
              <ul className="ballots">
                {own.map((vote, i) => (
                  <Ballot key={i} vote={vote} member={members.find(({ id }) => id === vote.member_id)} currency={motion.currency} />
                ))}
              </ul>
            </Part>
          </div>
        )
      })}
      {evidence.length > 0 && (
        <div className="wide">
          <Part heading="h3" title="Sources">
            <div className="exhibits">
              {evidence.map((item, i) => {
                const asked = wanted.press > 0 && text(item.id) === wanted.code
                return <Exhibit key={asked ? `${i} ${wanted.press}` : i} item={item} number={i + 1} wanted={asked} />
              })}
            </div>
          </Part>
        </div>
      )}
    </SourceContext>
  )
}

function Ballot({ vote, member, currency }: { vote: Fields; member: Member | undefined; currency: string | null }) {
  const key = text(vote.vote)
  const price = number(vote.price)
  const { words, codes, key: phrase } = digest(text(vote.reason))
  return (
    <li>
      <p className="ballot">
        <Chip vote={key} />
        <span title={member && coverage(member)}>
          <span aria-hidden="true">{member ? emojiOf(member) : '🏛️'} </span>
          <b>{member ? nameOf(member) : humanize(text(vote.member_id))}</b>
        </span>
        <span>
          {voteLabel(key)}
          {price != null && `, but at ${money(price, currency ?? 'USD')}`}
        </span>
      </p>
      <p className="reason">
        {words ? <Highlight words={words} mark={phrase} /> : <span className="quiet">No reason was recorded.</span>}
        <SourceLinks codes={codes} />
      </p>
    </li>
  )
}

/** The waiting orders that needed no motion, because the bill itself was the vote. */
export function BillsBought({ orders, sessions }: { orders: Order[]; sessions: SessionSummary[] }) {
  const own = orders.filter((order) => order.status === 'WAITING' && !order.motion_id && order.bill_id)
  if (own.length === 0) return null
  return (
    <p className="quiet more-rows">
      {own.map((order, i) => (
        <span key={order.id}>
          {i > 0 && (i === own.length - 1 ? ' and ' : ', ')}
          <BillLink id={order.bill_id} sessions={sessions}>
            {order.ticker}
          </BillLink>
        </span>
      ))}{' '}
      had no motion here. Congress voted on {own.length === 1 ? 'it as a bill' : 'them as bills'} instead.
    </p>
  )
}

/** The Treasurer's latest report: how the portfolio is doing, and whether each holding still makes sense. */
export function Report({ report }: { report: Fields }) {
  const health = sentences(withoutCodes(text(report.health)))
  const reviews = list(report.reviews).map(fields)
  if (health.length + reviews.length === 0) return null
  const day = text(report.day)
  return (
    <div className="report">
      <div className="who">
        <span aria-hidden="true">{TREASURER.emoji}</span>
        <h3>The Treasurer’s report</h3>
        <small className="quiet">{day && `${dayName(day)}. `}The Treasurer proposes, but has no vote.</small>
      </div>
      <Points items={health} />
      {reviews.length > 0 && (
        <ul className="ballots">
          {reviews.map((review, i) => (
            <li key={i}>
              <p className="ballot">
                <b>{text(review.ticker)}</b>
                <span>{humanize(text(review.verdict))}</span>
              </p>
              <p className="reason">
                <Highlight words={withoutCodes(text(review.reason)) || 'No reason was recorded.'} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
