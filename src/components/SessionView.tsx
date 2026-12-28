import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Selection } from '../hooks/useQuery.ts'
import type { SessionRecord } from '../lib/data.ts'
import { readableNote } from '../lib/labels.ts'
import { billKey, CHAMBERS, orderRounds } from '../lib/logic.ts'
import { fields, statusHistory, texts } from '../lib/parse.ts'
import { withoutCodes } from '../lib/prose.ts'
import type { Bill, Member, Vote } from '../lib/types.ts'
import { BillDetail } from './BillDetail.tsx'
import { Fold, HowItWorks } from './Fold.tsx'
import { MemberProfile } from './MemberProfile.tsx'
import { Part } from './Panel.tsx'
import { Picks } from './Picks.tsx'
import { RoundPanel } from './RoundPanel.tsx'
import { Stepper } from './Stepper.tsx'

interface Props {
  record: SessionRecord
  members: Member[]
  billParam: string | null
  roundParam: string | null
  select: (selection: Selection, history: 'push' | 'replace') => void
  /** The heading and the session picker, above the predictions. */
  head: ReactNode
}

export function SessionView({ record, members, billParam, roundParam, select, head }: Props) {
  const { session, bills, votes } = record
  const [profile, setProfile] = useState<string>()

  const chambers = useMemo(() => new Map(members.map((member) => [member.id, member.chamber])), [members])
  const chamberOf = useCallback((memberId: string) => chambers.get(memberId), [chambers])
  const votesByBill = useMemo(() => Map.groupBy(votes, (vote) => vote.bill_id), [votes])
  const roundsOf = (bill: Bill) =>
    orderRounds((votesByBill.get(bill.id) ?? []).map((vote) => vote.round), statusHistory(bill.data))

  const bill =
    bills.find((candidate) => billKey(candidate) === billParam || candidate.id === billParam) ??
    bills.find((candidate) => candidate.published) ??
    bills[0]
  const billVotes = useMemo<Vote[]>(() => (bill && votesByBill.get(bill.id)) || [], [bill, votesByBill])
  const rounds = useMemo(() => (bill ? roundsOf(bill) : []), [bill, votesByBill])
  const round = roundParam && rounds.includes(roundParam) ? roundParam : rounds[0]

  const show = (next: Bill, nextRound?: string) =>
    select({ session: session.id, bill: billKey(next), round: nextRound ?? roundsOf(next)[0] }, 'push')
  const key = bill && billKey(bill)
  const showRound = useCallback(
    (next: string) => select({ session: session.id, bill: key, round: next }, 'replace'),
    [select, session.id, key],
  )

  // Put whatever was opened by default into the URL, so it can be shared as is.
  useEffect(() => select({ session: session.id, bill: key, round }, 'replace'), [select, session.id, key, round])

  const member = members.find((candidate) => candidate.id === profile)
  return (
    <main className="wrap cols">
      <div className="side">
        {head}
        <Picks bills={bills} selected={bill?.id} onSelect={show} />
      </div>
      <div className="view">
        {!bill && <p className="message">No bills were filed in this session, so there were no votes.</p>}
        {bill && !round && <p className="message">No votes are recorded for this bill.</p>}
        {bill && round && (
          <>
            <RoundPanel
              bill={bill}
              bills={bills}
              members={members}
              chamberOf={chamberOf}
              votes={billVotes}
              rounds={rounds}
              round={round}
              onOpenMember={setProfile}
            />
            <Stepper key={bill.id} rounds={rounds} selected={round} onSelect={showRound} />
          </>
        )}
        {bill && (
          <BillDetail bill={bill} bills={bills} members={members} onSelectBill={show} onOpenMember={setProfile} />
        )}
        <SessionNotes data={session.data} />
        <HowItWorks lines={STEPS} />
      </div>
      {member && (
        <MemberProfile
          key={member.id}
          member={member}
          bills={bills}
          votesByBill={votesByBill}
          dryRun={session.dry_run}
          onShow={(next, nextRound) => {
            setProfile(undefined)
            show(next, nextRound)
            // The seat that opened the profile may have moved, so move focus to the chamber.
            requestAnimationFrame(() => document.getElementById('chamber')?.focus())
          }}
          onClose={() => setProfile(undefined)}
        />
      )}
    </main>
  )
}

function SessionNotes({ data }: { data: unknown }) {
  // Their evidence codes have no list of sources here to point to.
  const [mattered, notes] = [fields(data).what_matters, fields(data).notes].map((lines) => texts(lines).map(withoutCodes).filter(Boolean))
  if (mattered.length + notes.length === 0) return null
  return (
    <section className="panel session-notes" aria-label="About this session">
      {mattered.length > 0 && (
        <Part title="What mattered this session">
          <Lines lines={mattered} />
        </Part>
      )}
      {notes.length > 0 && (
        <div className="part">
          <Fold name="Clerk’s notes">
            <Lines lines={notes} />
          </Fold>
        </div>
      )}
    </section>
  )
}

const Lines = ({ lines }: { lines: string[] }) => (
  <ul>
    {lines.map((line, i) => (
      <li key={i}>{readableNote(line)}</li>
    ))}
  </ul>
)

const { House, Senate } = CHAMBERS
const STEPS = [
  'After each trading day, AI researchers collect prices, filings and company news, with a source for every fact.',
  `The ${House.seats} representatives propose stocks, each from their own field, and vote. A bill needs ${House.pass} votes.`,
  `The ${Senate.seats} senators look for what’s wrong with it and can change its terms. It needs ${Senate.pass} votes.`,
  'The President can veto it. The Chief Justice scores it before reading the debate, then upholds it or strikes it down.',
  'What’s left is published here, and the portfolio can buy it.',
  'AI plays every member. None of them is a real person, and nothing here is investment advice.',
]
