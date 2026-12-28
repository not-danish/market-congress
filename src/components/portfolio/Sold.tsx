import { dayName, gain, money, moneyMove } from '../../lib/format.ts'
import { soldLabel } from '../../lib/labels.ts'
import type { Summary } from '../../lib/portfolio.ts'
import type { Portfolio, Sale, SessionSummary } from '../../lib/types.ts'
import { BillLink, Cell, Change, Section, useFold } from './parts.tsx'

interface Props {
  portfolio: Portfolio
  sold: Sale[]
  summary: Summary
  market: string
  sessions: SessionSummary[]
}

export function Sold({ portfolio, sold, summary, market, sessions }: Props) {
  const [shown, more] = useFold(sold.length, 10)
  if (sold.length === 0)
    return (
      <Section id="sold" title="What it sold">
        <p>Nothing has been sold yet.</p>
      </Section>
    )
  const { winners, averageSale } = summary
  return (
    <Section
      id="sold"
      title="What it sold"
      note={
        <p>
          {winners != null && `${winners} of ${sold.length} ${sold.length === 1 ? 'sale' : 'sales'} made money. `}
          {averageSale != null && `The average was ${gain(averageSale)}. `}
          Newest first.
        </p>
      }
    >
      <div className="table sold">
        <p className="heads" aria-hidden="true">
          <span>Stock</span>
          <span>Bought</span>
          <span>Sold</span>
          <span>Gain</span>
          <span>{market}</span>
          <span>Why</span>
        </p>
        <ul>
          {sold.slice(0, shown).map((sale) => (
            <li key={sale.id} className="entry entry-row">
              <span className="stock">
                <b>{sale.ticker}</b> <small>{sale.name}</small>
              </span>
              <Cell label="Bought">
                {money(sale.paid, sale.currency)} <small>{dayName(sale.bought_on)}</small>
              </Cell>
              <Cell label="Sold">
                {money(sale.sold_at, sale.currency)} <small>{dayName(sale.sold_on)}</small>
              </Cell>
              <Cell label="Gain" data-main>
                <Change value={sale.gain_pct} /> <small>{moneyMove(sale.gain, portfolio.currency)}</small>
              </Cell>
              <Cell label={market}>{gain(sale.market_pct)}</Cell>
              <Cell label="Why" data-why>
                {soldLabel(sale.why)}{' '}
                <small>
                  <BillLink id={sale.bill_id} sessions={sessions} />
                </small>
              </Cell>
            </li>
          ))}
        </ul>
        {more}
      </div>
    </Section>
  )
}
