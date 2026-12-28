import { useState, type CSSProperties, type ReactNode } from 'react'
import { useOpen } from '../../hooks/useOpen.ts'
import { conviction, dayName, gain, money, moneyMove, share } from '../../lib/format.ts'
import { humanize, lowerFirst, termLabel } from '../../lib/labels.ts'
import { between, bySize, holdingKey, type Summary } from '../../lib/portfolio.ts'
import { fields, list, number, text, texts, type Fields } from '../../lib/parse.ts'
import { withoutCodes } from '../../lib/prose.ts'
import { billLink } from '../../lib/route.ts'
import type { Holding, Portfolio, SessionSummary } from '../../lib/types.ts'
import { Part, Rows } from '../Panel.tsx'
import { Points } from '../Points.tsx'
import { BillLink, Cell, Change, Entry, Section, Thesis } from './parts.tsx'

interface Props {
  portfolio: Portfolio
  holdings: Holding[]
  summary: Summary
  market: string
  sessions: SessionSummary[]
}

export function Holdings({ portfolio, holdings, summary, market, sessions }: Props) {
  const { open, set } = useOpen()
  /** The stock being pointed at, in the picture or in the rows. */
  const [hot, setHot] = useState<string>()
  const stocks = bySize(holdings)
  const cash = summary.cashShare ?? 0
  if (stocks.length === 0)
    return (
      <Section id="holds" title="What it holds">
        <p>No stocks right now. All of the money is in cash.</p>
      </Section>
    )
  const point = (key: string) => ({ onPointerEnter: () => setHot(key), onPointerLeave: () => setHot(undefined), 'data-hot': hot === key || undefined })
  return (
    <Section
      id="holds"
      title="What it holds"
      note={
        <p>
          {stocks.length} {stocks.length === 1 ? 'stock' : 'stocks'}
          {summary.cashShare != null && ` and ${share(cash)} in cash`}. Each stock is sold at its sell price, at its stop
          or at the end of its last day, whichever comes first.
        </p>
      }
    >
      {/* The rows below say the same in words. */}
      <div className="split" aria-hidden="true" data-pointing={hot !== undefined || undefined}>
        {stocks.map((holding) => {
          const key = holdingKey(holding)
          return (
            <span key={key} style={{ '--part': holding.weight_pct } as CSSProperties} {...point(key)} onClick={() => set(key)}>
              <b>{holding.ticker}</b>
              <small>{share(holding.weight_pct, true)}</small>
            </span>
          )
        })}
        {cash > 0 && (
          <span className="cash" style={{ '--part': cash } as CSSProperties}>
            <b>Cash</b>
            <small>{share(cash, true)}</small>
          </span>
        )}
      </div>
      <div className="table holdings">
        <p className="heads" aria-hidden="true">
          <span>Stock</span>
          <span>Share</span>
          <span>Paid</span>
          <span>Now</span>
          <span>Gain</span>
          <span>{market}</span>
          <span>Stop to sell price</span>
        </p>
        <ul>
          {stocks.map((holding) => {
            const key = holdingKey(holding)
            const { currency } = holding
            return (
              <Entry
                key={key}
                open={open.has(key)}
                onToggle={() => set(key)}
                {...point(key)}
                onFocus={() => setHot(key)}
                onBlur={() => setHot(undefined)}
                summary={
                  <>
                    <span className="stock">
                      <b>{holding.ticker}</b> <small>{holding.name}</small>
                    </span>
                    <Cell label="Share">{share(holding.weight_pct, true)}</Cell>
                    <Cell label="Paid">{money(holding.paid, currency)}</Cell>
                    <Cell label="Now">{money(holding.price, currency)}</Cell>
                    <Cell label="Gain" data-main>
                      <Change value={holding.gain_pct} />
                    </Cell>
                    <Cell label={market}>{gain(holding.market_pct)}</Cell>
                    <Gauge holding={holding} />
                  </>
                }
              >
                <Detail holding={holding} portfolio={portfolio} sessions={sessions} />
              </Entry>
            )
          })}
        </ul>
      </div>
    </Section>
  )
}

/** Where the price sits between the stop and the sell price, with a tick where it was bought. */
function Gauge({ holding }: { holding: Holding }) {
  const { price, paid, stop_price: stop, sell_price: sell, currency } = holding
  const now = between(price, stop, sell)
  if (now == null || stop == null || sell == null) return <Cell label="Stop to sell price" data-why>Not set</Cell>
  return (
    <span className="gauge" style={{ '--now': now, '--paid': between(paid, stop, sell) } as CSSProperties}>
      <span className="visually-hidden">
        The price is {Math.round(now * 100)}% of the way from its stop, {money(stop, currency)}, to its sell price, {money(sell, currency)}.
      </span>
      <i aria-hidden="true" />
      <small aria-hidden="true">
        <span>{money(stop, currency)}</span>
        <span>{money(sell, currency)}</span>
      </small>
    </span>
  )
}

function Detail({ holding, portfolio, sessions }: { holding: Holding; portfolio: Portfolio; sessions: SessionSummary[] }) {
  const { currency } = holding
  const data = fields(holding.data)
  const changes = list(data.changes).map(fields)
  const left = holding.days_left
  return (
    <>
      <div className="column">
        <Part heading="h3" title="Why it was bought">
          <Thesis words={holding.thesis} />
        </Part>
        <Part heading="h3" title="What would prove it wrong">
          <Points items={texts(data.invalidation).map(withoutCodes)} />
        </Part>
      </div>
      <div className="column">
        <Part heading="h3" title="The holding">
          <Rows
            rows={[
              ['Company', holding.name],
              ['Sector', holding.sector_group && humanize(holding.sector_group)],
              ['Shares', `${holding.shares}, worth ${money(holding.value, portfolio.currency)}`],
              ['Gain', moneyMove(holding.gain, portfolio.currency)],
              ['Bought', holding.bought_on && dayName(holding.bought_on)],
              ['Price from', holding.price_day && holding.price_day !== portfolio.as_of && dayName(holding.price_day)],
              ['Sell price', holding.sell_price != null && money(holding.sell_price, currency)],
              ['Stop', holding.stop_price != null && money(holding.stop_price, currency)],
              [
                'Last day',
                holding.last_day &&
                  `${dayName(holding.last_day)}${left == null ? '' : `, ${left} trading ${left === 1 ? 'day' : 'days'} left`}`,
              ],
              ['Expected', holding.expected_pct != null && gain(holding.expected_pct)],
              ['Conviction', holding.conviction != null && conviction(holding.conviction)],
              ['Bill', billLink(holding.bill_id, sessions) && <BillLink id={holding.bill_id} sessions={sessions} />],
            ]}
          />
        </Part>
        {changes.length > 0 && (
          <Part heading="h3" title="Changed by vote">
            <ul>
              {changes.map((change, i) => (
                <li key={i}>
                  {termLabel(text(change.field))} {term(change, 'before', currency)}, now {term(change, 'after', currency)}{' '}
                  <small>{text(change.day) && dayName(text(change.day))}</small>
                </li>
              ))}
            </ul>
          </Part>
        )}
      </div>
    </>
  )
}

/** One side of a changed term: a price in the stock's currency, or a day. */
function term(change: Fields, side: 'before' | 'after', currency: string): ReactNode {
  const value = change[side]
  const amount = number(value)
  if (amount != null) return money(amount, currency)
  const words = text(value)
  return /^\d{4}-\d{2}-\d{2}$/.test(words) ? dayName(words) : words ? lowerFirst(words) : 'not set'
}
