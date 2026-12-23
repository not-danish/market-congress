import { Fragment, useEffect, useRef } from 'react'
import { probability } from '../lib/format.ts'
import { roundLabel } from '../lib/labels.ts'
import { orderRounds, voteKey } from '../lib/logic.ts'
import { statusHistory } from '../lib/parse.ts'
import type { Bill, Member, Vote } from '../lib/types.ts'
import { Direction } from './Direction.tsx'
import { Identity } from './MemberCard.tsx'
import { Notice } from './Notice.tsx'
import { Reason } from './Reason.tsx'
import { VoteMark } from './VoteMark.tsx'

interface Props {
  member: Member
  bills: Bill[]
  votesByBill: Map<string, Vote[]>
  dryRun: boolean
  onShow: (bill: Bill, round: string) => void
  onClose: () => void
}

export function MemberProfile({ member, bills, votesByBill, dryRun, onShow, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  const record = bills
    .map((bill) => {
      const own = (votesByBill.get(bill.id) ?? []).filter((vote) => vote.member_id === member.id)
      const order = orderRounds(own.map((vote) => vote.round), statusHistory(bill.data))
      return { bill, votes: own.toSorted((a, b) => order.indexOf(a.round) - order.indexOf(b.round)) }
    })
    .filter(({ votes }) => votes.length > 0)
  const about = [
    ['Lens', member.lens],
    ['Watches', member.watches],
    ['Stated bias', member.bias],
  ] as const

  return (
    <dialog
      ref={dialog}
      className="profile"
      aria-labelledby="profile-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div className="profile-body">
        <header>
          <Identity member={member} heading="h2" />
          <button type="button" className="go" aria-label="Close" onClick={() => dialog.current?.close()}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 5 15 15M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <dl className="rows">
          {about.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value || 'Not stated'}</dd>
            </div>
          ))}
        </dl>
        <h3>Votes this session {dryRun && <span className="tag">Test data</span>}</h3>
        {record.length === 0 && <p className="quiet">This member has no recorded votes in this session.</p>}
        {record.map(({ bill, votes }) => (
          <table key={bill.id}>
            <caption>
              <b>{bill.ticker}</b> <Direction value={bill.direction} />
            </caption>
            <thead className="visually-hidden">
              <tr>
                <th scope="col">Round</th>
                <th scope="col">Vote</th>
                <th scope="col">Conviction out of 100, and probability</th>
              </tr>
            </thead>
            <tbody>
              {votes.map((vote) => (
                <Fragment key={vote.round}>
                  <tr>
                    <td>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          dialog.current?.close()
                          onShow(bill, vote.round)
                        }}
                      >
                        {roundLabel(vote.round)}
                      </button>
                    </td>
                    <td>
                      <VoteMark vote={voteKey(vote)} />
                    </td>
                    <td>
                      {[
                        vote.conviction != null && `${vote.conviction} of 100`,
                        vote.probability != null && probability(vote.probability),
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </td>
                  </tr>
                  <tr className="because">
                    <td colSpan={3}>
                      <Reason vote={vote} />
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        ))}
        <p className="quiet">The figures are conviction, then probability.</p>
        <Notice />
      </div>
    </dialog>
  )
}
