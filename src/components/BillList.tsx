import { useEffect, useRef } from 'react'
import { statusLabel } from '../lib/labels.ts'
import { billKey, score, SENATE_PASSAGE, tally, type Chamber } from '../lib/logic.ts'
import type { Bill, Vote } from '../lib/types.ts'
import { Direction } from './Direction.tsx'

interface Props {
  bills: Bill[]
  votesByBill: Map<string, Vote[]>
  chamberOf: (memberId: string) => string | undefined
  selected: string
  onSelect: (bill: Bill) => void
}

export function BillList({ bills, votesByBill, chamberOf, selected, onSelect }: Props) {
  const current = useRef<HTMLButtonElement>(null)
  const strip = useRef<HTMLUListElement>(null)
  // On phones the list is a sideways strip. Keep the selected bill in view
  // without moving the page, which scrollIntoView could do.
  useEffect(() => {
    const item = current.current
    const box = strip.current
    if (item && box) box.scrollLeft = item.offsetLeft - (box.clientWidth - item.offsetWidth) / 2
  }, [selected])

  const count = (bill: Bill, rounds: string[], chamber: Chamber) => {
    const votes = votesByBill.get(bill.id) ?? []
    for (const round of rounds) {
      const result = tally(round, chamber, votes.filter((vote) => vote.round === round), chamberOf)
      if (result) return { score: score(result), voided: result.counts.find(([key]) => key === 'YEA_VOIDED')?.[1] }
    }
    return null
  }

  return (
    <nav className="bills" aria-labelledby="bills-title">
      <h2 id="bills-title">
        Bills <span className="count">{bills.length}</span>
      </h2>
      <ul ref={strip}>
        {bills.map((bill) => {
          const house = count(bill, ['HOUSE_FLOOR'], 'House')
          const senate = count(bill, SENATE_PASSAGE, 'Senate')
          return (
            <li key={bill.id}>
              <button
                type="button"
                ref={bill.id === selected ? current : undefined}
                aria-current={bill.id === selected || undefined}
                data-bill={billKey(bill)}
                onClick={() => onSelect(bill)}
              >
                <span className="ticker">{bill.ticker}</span>
                <Direction value={bill.direction} />
                <span className="bill-count">
                  House floor {house?.score ?? 'no vote'}
                  {house?.voided && `, ${house.voided} voided`}
                </span>
                <span className="bill-count">Senate {senate?.score ?? 'no vote'}</span>
                <span className="bill-status" data-published={bill.published || undefined}>
                  {statusLabel(bill.status)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
