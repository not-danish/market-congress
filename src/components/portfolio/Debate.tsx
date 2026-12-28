import { useState, type ReactNode } from 'react'
import { emojiOf, nameOf } from '../../lib/cast.ts'
import { money, shortDay } from '../../lib/format.ts'
import { humanize, voteLabel } from '../../lib/labels.ts'
import { fields, list, number, text, webUrl, type Fields } from '../../lib/parse.ts'
import { counts, noteWords } from '../../lib/portfolio.ts'
import { withoutCodes } from '../../lib/prose.ts'
import { billLink } from '../../lib/route.ts'
import type { Member, Motion, SessionSummary } from '../../lib/types.ts'
import { sourceOf } from '../Panel.tsx'

/** What a button opened takes the focus from it, because the button goes away. */
export const takeFocus = (element: HTMLElement | null) => element?.focus({ preventScroll: true })

/** A button that gives way to what it opens. */
function Ask({ words, children }: { words: string; children: ReactNode }) {
  const [asked, setAsked] = useState(false)
  if (asked)
    return (
      <div className="answer" tabIndex={-1} ref={takeFocus}>
        {children}
      </div>
    )
  return (
    <button type="button" className="text-button" onClick={() => setAsked(true)}>
      {words}
    </button>
  )
}

interface Props {
  motion: Motion | undefined
  members: Member[]
}

/** "Read the debate" opens the motion behind a row. A prediction became an order without one, so it links to its bill. */
export function ReadDebate({ motion, members, billId, sessions }: Props & { billId: string | null; sessions: SessionSummary[] }) {
  const link = billLink(billId, sessions)
  if (motion)
    return (
      <Ask words="Read the debate">
        <Debate motion={motion} members={members} />
      </Ask>
    )
  return (
    link && (
      <a className="text-button" href={link.href}>
        Read the debate
      </a>
    )
  )
}

/** What happened to a motion on the way, both sides of it and the counts, then every vote and source for those who ask. */
export function Debate({ motion, members }: { motion: Motion; members: Member[] }) {
  const notes = list(motion.notes).map(noteWords).filter(Boolean)
  const votes = list(motion.votes).map(fields)
  const sources = list(motion.evidence).map(fields)
  const result = counts(motion)
  return (
    <div className="debate">
      {notes.map((note) => (
        <p key={note}>{note}.</p>
      ))}
      <h4>For</h4>
      <p>{withoutCodes(text(motion.case_for)) || 'Nothing was recorded.'}</p>
      <h4>Against</h4>
      <p>{withoutCodes(text(motion.case_against)) || 'Nothing was put forward.'}</p>
      {result && <p className="count">{result}</p>}
      <div className="asks">
        {votes.length > 0 && (
          <Ask words={votes.length === 1 ? 'Show the vote' : `Show all ${votes.length} votes`}>
            <ul>
              {votes.map((vote, i) => (
                <Ballot key={i} vote={vote} member={members.find(({ id }) => id === vote.member_id)} currency={motion.currency ?? 'USD'} />
              ))}
            </ul>
          </Ask>
        )}
        {sources.length > 0 && (
          <Ask words="Show sources">
            <ul>
              {sources.map((source, i) => (
                <Source key={i} source={source} />
              ))}
            </ul>
          </Ask>
        )}
      </div>
    </div>
  )
}

function Ballot({ vote, member, currency }: { vote: Fields; member: Member | undefined; currency: string }) {
  const price = number(vote.price)
  return (
    <li>
      <b>
        {member && <span aria-hidden="true">{emojiOf(member)} </span>}
        {member ? nameOf(member) : humanize(text(vote.member_id))}
      </b>{' '}
      <span className="quiet">
        {voteLabel(text(vote.vote))}
        {price != null && `, but at ${money(price, currency)}`}
      </span>
      <small>{withoutCodes(text(vote.reason)) || 'No reason was recorded.'}</small>
    </li>
  )
}

function Source({ source }: { source: Fields }) {
  const url = webUrl(source.url)
  const name = sourceOf(source)
  const day = /^\d{4}-\d{2}-\d{2}/.exec(text(source.as_of))?.[0]
  return (
    <li>
      {withoutCodes(text(source.claim)) || 'No description.'}
      <small>
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer nofollow">
            {name}
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : (
          name
        )}
        {day && `, ${shortDay(day)}`}
      </small>
    </li>
  )
}
