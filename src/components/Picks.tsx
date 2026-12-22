import { percentMove, probability } from '../lib/format.ts'
import { listLabel } from '../lib/labels.ts'
import { expectedMove } from '../lib/move.ts'
import type { Bill } from '../lib/types.ts'
import { Direction } from './Direction.tsx'

interface Props {
  bills: Bill[]
  dryRun: boolean
  selected: string | undefined
  onSelect: (bill: Bill) => void
}

export function Picks({ bills, dryRun, selected, onSelect }: Props) {
  const picks = bills.filter((bill) => bill.published)
  return (
    <section className="picks" aria-labelledby="picks-title">
      <h2 id="picks-title">
        Published picks {dryRun && <span className="test-tag">Test data</span>}
      </h2>
      {picks.length === 0 ? (
        <p className="quiet">No picks were published in this session.</p>
      ) : (
        <ul>
          {picks.map((bill) => (
            <li key={bill.id}>
              <button type="button" aria-pressed={bill.id === selected} onClick={() => onSelect(bill)}>
                <span className="pick-name">
                  <span className="ticker">{bill.ticker}</span>
                  <Direction value={bill.direction} />
                </span>
                <span className="pick-move">{percentMove(expectedMove(bill.data).move)}</span>
                <span className="pick-note">
                  Probability {probability(bill.probability)}
                  {bill.list?.endsWith('_MEDIUM') && `. ${listLabel(bill.list)}`}
                  {bill.status === 'MUST_PASS' && '. Must-pass pick'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
