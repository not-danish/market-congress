import { useCallback, useEffect, useMemo, useState } from 'react'
import type { SessionRecord } from '../lib/data.ts'
import { readableNote } from '../lib/labels.ts'
import { billKey, orderRounds } from '../lib/logic.ts'
import { fields, statusHistory, texts } from '../lib/parse.ts'
import type { Bill, Member, Vote } from '../lib/types.ts'
import type { Selection } from '../hooks/useQuery.ts'
import { BillDetail } from './BillDetail.tsx'
import { BillList } from './BillList.tsx'
import { MemberProfile } from './MemberProfile.tsx'
import { Picks } from './Picks.tsx'
import { RoundPanel } from './RoundPanel.tsx'

interface Props {
  record: SessionRecord
  members: Member[]
  billParam: string | null
  roundParam: string | null
  select: (selection: Selection, history: 'push' | 'replace') => void
}

export function SessionView({ record, members, billParam, roundParam, select }: Props) {
  const { session, bills, votes } = record
  const [profile, setProfile] = useState<string>()

  const chambers = useMemo(() => new Map(members.map((member) => [member.id, member.chamber])), [members])
  const chamberOf = useCallback((memberId: string) => chambers.get(memberId), [chambers])
  const votesByBill = useMemo(() => Map.groupBy(votes, (vote) => vote.bill_id), [votes])
  const votesOf = (bill: Bill): Vote[] => votesByBill.get(bill.id) ?? []
  const roundsOf = (bill: Bill) => orderRounds(votesOf(bill).map((vote) => vote.round), statusHistory(bill.data))

  const bill =
    bills.find((candidate) => billKey(candidate) === billParam || candidate.id === billParam) ??
    bills.find((candidate) => candidate.published) ??
    bills[0]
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
    <>
      <Picks bills={bills} dryRun={session.dry_run} selected={bill?.id} onSelect={show} />
      {bill ? (
        <div className="panes">
          <BillList bills={bills} votesByBill={votesByBill} chamberOf={chamberOf} selected={bill.id} onSelect={show} />
          <RoundPanel
            key={bill.id}
            bill={bill}
            members={members}
            chamberOf={chamberOf}
            votes={votesOf(bill)}
            rounds={rounds}
            round={round}
            onRound={showRound}
            onOpenMember={setProfile}
          />
          <BillDetail
            bill={bill}
            bills={bills}
            members={members}
            dryRun={session.dry_run}
            onSelectBill={show}
            onOpenMember={setProfile}
          />
        </div>
      ) : (
        <p className="message">No bills were filed in this session, so there were no votes.</p>
      )}
      <SessionNotes data={session.data} />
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
            // The seat that opened the profile may be gone, so move focus to the round.
            requestAnimationFrame(() => document.getElementById('round-title')?.focus())
          }}
          onClose={() => setProfile(undefined)}
        />
      )}
    </>
  )
}

function SessionNotes({ data }: { data: unknown }) {
  const lists = [
    ['What mattered', texts(fields(data).what_matters)],
    ["Clerk's notes", texts(fields(data).notes)],
  ] as const
  return lists.map(
    ([title, items]) =>
      items.length > 0 && (
        <section className="session-notes" key={title}>
          <h2>{title}</h2>
          <ul className="lines">
            {items.map((item, i) => (
              <li key={i}>{readableNote(item)}</li>
            ))}
          </ul>
        </section>
      ),
  )
}
