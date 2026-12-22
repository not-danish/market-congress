import { useMemo, useState } from 'react'
import { conviction, probability } from '../lib/format.ts'
import { lowerFirst, readableNote, roundLabel, roundNote, statusLabel, voteLabel } from '../lib/labels.ts'
import { roundOutcome, tally, voteKey, type Tally } from '../lib/logic.ts'
import { statusHistory } from '../lib/parse.ts'
import type { Bill, Member, Vote } from '../lib/types.ts'
import { Chamber } from './Chamber.tsx'
import { Stepper } from './Stepper.tsx'
import { VoteMark } from './VoteMark.tsx'

interface Props {
  bill: Bill
  members: Member[]
  chamberOf: (memberId: string) => string | undefined
  votes: Vote[]
  rounds: string[]
  round: string | undefined
  onRound: (round: string) => void
  onOpenMember: (memberId: string) => void
}

export function RoundPanel({ bill, members, chamberOf, votes, rounds, round, onRound, onOpenMember }: Props) {
  const [active, setActive] = useState<string>()
  const roundVotes = useMemo(() => votes.filter((vote) => vote.round === round), [votes, round])
  const byMember = useMemo(() => new Map(roundVotes.map((vote) => [vote.member_id, vote])), [roundVotes])
  const house = round ? tally(round, 'House', roundVotes, chamberOf) : null
  const senate = round ? tally(round, 'Senate', roundVotes, chamberOf) : null
  const outcome = round ? roundOutcome(round, statusHistory(bill.data)) : undefined
  const unseated = roundVotes.filter((vote) => !chamberOf(vote.member_id))

  return (
    <section className="round" aria-labelledby="round-title">
      {round && <Stepper rounds={rounds} selected={round} onSelect={onRound} />}
      <div className="round-heading" aria-live="polite">
        <h2 id="round-title" tabIndex={-1}>
          {bill.ticker}: {round ? roundLabel(round) : 'no votes yet'}
        </h2>
        <p>
          {round ? roundNote(round) : 'No votes are recorded for this bill.'}
          {outcome && (
            <>
              {' '}
              <strong>Outcome: {lowerFirst(statusLabel(outcome.status))}</strong>
              {outcome.note && <> ({readableNote(outcome.note)})</>}.
            </>
          )}
        </p>
      </div>
      <div className="round-body">
        <div className="tallies">
          {[house, senate].map((result) => result && <TallyRow key={result.chamber} result={result} />)}
        </div>
        <Chamber
          members={members}
          votes={byMember}
          house={house}
          senate={senate}
          active={active}
          onActive={setActive}
          onOpen={onOpenMember}
        />
        <Readout
          member={members.find((member) => member.id === active)}
          vote={active ? byMember.get(active) : undefined}
          onOpen={onOpenMember}
        />
      </div>
      {unseated.length > 0 && (
        <p className="quiet">
          Also voting, but not on the roster:{' '}
          {unseated.map((vote) => `${vote.member_id} (${voteLabel(voteKey(vote))})`).join(', ')}.
        </p>
      )}
    </section>
  )
}

function TallyRow({ result: { chamber, counts, needed } }: { result: Tally }) {
  return (
    <div className="tally" data-tally={chamber}>
      <b>{chamber}</b>
      <ul>
        {counts.map(([key, count]) => (
          <li key={key} data-vote={key} data-count={count}>
            <VoteMark vote={key} count={count} />
          </li>
        ))}
      </ul>
      {needed && (
        <span className="needed">
          {needed.needs} of {needed.of} needed{needed.key === 'OVERRIDE' && ' to override'}:{' '}
          <b>{needed.reached ? 'reached' : 'not reached'}</b>
        </span>
      )}
    </div>
  )
}

interface ReadoutProps {
  member: Member | undefined
  vote: Vote | undefined
  onOpen: (memberId: string) => void
}

function Readout({ member, vote, onOpen }: ReadoutProps) {
  if (!member) {
    return (
      <div className="readout">
        <p className="quiet">Point at, focus or tap a seat to see how that member voted and why.</p>
      </div>
    )
  }
  return (
    <div className="readout" data-readout={member.id}>
      <div className="readout-head">
        <h3>{member.title}</h3>
        <button type="button" className="text-button" onClick={() => onOpen(member.id)}>
          Open profile
        </button>
      </div>
      {vote ? (
        <>
          <dl className="figures">
            <div>
              <dt>Vote</dt>
              <dd>
                <VoteMark vote={voteKey(vote)} />
              </dd>
            </div>
            <div>
              <dt>Conviction</dt>
              <dd>{conviction(vote.conviction)}</dd>
            </div>
            <div>
              <dt>Probability</dt>
              <dd>{probability(vote.probability)}</dd>
            </div>
          </dl>
          <p>{vote.reason || <span className="quiet">No reason was recorded.</span>}</p>
        </>
      ) : (
        <p className="quiet">No vote in this round.</p>
      )}
    </div>
  )
}
