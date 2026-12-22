import { useEffect, useRef } from 'react'
import { probability } from '../lib/format.ts'
import { roundLabel } from '../lib/labels.ts'
import { orderRounds, voteKey } from '../lib/logic.ts'
import { statusHistory } from '../lib/parse.ts'
import type { Bill, Member, Vote } from '../lib/types.ts'
import { Notice } from './Notice.tsx'
import { Direction } from './Direction.tsx'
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
      return { bill, votes: own.sort((a, b) => order.indexOf(a.round) - order.indexOf(b.round)) }
    })
    .filter(({ votes }) => votes.length > 0)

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
          <h2 id="profile-title">{member.title}</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        <dl className="profile-facts">
          {(
            [
              ['Lens', member.lens],
              ['Watches', member.watches],
              ['Stated bias', member.bias],
            ] as const
          ).map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value || 'Not stated'}</dd>
            </div>
          ))}
        </dl>
        <h3>Votes this session {dryRun && <span className="test-tag">Test data</span>}</h3>
        {record.length === 0 && <p className="quiet">This member has no recorded votes in this session.</p>}
        {record.map(({ bill, votes }) => (
          <table key={bill.id}>
            <caption>
              <span className="ticker">{bill.ticker}</span> <Direction value={bill.direction} />
            </caption>
            <thead>
              <tr>
                <th scope="col">Round</th>
                <th scope="col">Vote</th>
                <th scope="col">
                  <abbr title="Conviction, out of 100">Conv.</abbr>
                </th>
                <th scope="col">
                  <abbr title="Probability">Prob.</abbr>
                </th>
              </tr>
            </thead>
            <tbody>
              {votes.map((vote) => (
                <tr key={vote.round}>
                  <td>
                    <button type="button" className="text-button" onClick={() => {
                        dialog.current?.close()
                        onShow(bill, vote.round)
                      }}>
                      {roundLabel(vote.round)}
                    </button>
                  </td>
                  <td>
                    <VoteMark vote={voteKey(vote)} />
                  </td>
                  <td>{vote.conviction ?? '–'}</td>
                  <td>{vote.probability == null ? '–' : probability(vote.probability)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        <Notice />
      </div>
    </dialog>
  )
}
