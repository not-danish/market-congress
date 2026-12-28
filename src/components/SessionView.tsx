import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Selection } from '../hooks/useQuery.ts'
import type { SessionRecord } from '../lib/data.ts'
import { readableNote } from '../lib/labels.ts'
import { billKey, orderRounds } from '../lib/logic.ts'
import { fields, statusHistory, texts } from '../lib/parse.ts'
import { withoutCodes } from '../lib/prose.ts'
import type { Bill, Member, Vote } from '../lib/types.ts'
import { BillDetail } from './BillDetail.tsx'
import { MemberProfile } from './MemberProfile.tsx'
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
  const lists = [
    // Its evidence codes have no list of sources here to point to.
    ['What mattered this session', texts(fields(data).what_matters).map(withoutCodes)],
    ["Clerk's notes", texts(fields(data).notes)],
  ] as const
  if (lists.every(([, items]) => items.length === 0)) return null
  return (
    <section className="panel session-notes" aria-label="About this session">
      {lists.map(
        ([title, items]) =>
          items.length > 0 && (
            <div className="part" key={title}>
              <h2>{title}</h2>
              <ul>
                {items.map((item, i) => (
                  <li key={i}>{readableNote(item)}</li>
                ))}
              </ul>
            </div>
          ),
      )}
    </section>
  )
}
