import { useState, type ReactNode } from 'react'
import { TREASURER } from '../../lib/cast.ts'
import { companyName, dayName, gain, longDayName, money, roundMoney, share, shortDay } from '../../lib/format.ts'
import { humanize, motionLabel, orderEnd, orderLabel, soldLabel } from '../../lib/labels.ts'
import { fields, list, text, type Fields } from '../../lib/parse.ts'
import {
  activity,
  buyOrder,
  bySize,
  counts,
  gapWords,
  isSale,
  limit,
  noteWords,
  opening,
  pendingOrders,
  type Activity as Event,
  type Summary,
} from '../../lib/portfolio.ts'
import type { PortfolioRecord } from '../../lib/portfolioData.ts'
import { withoutCodes } from '../../lib/prose.ts'
import type { Member, SessionSummary, Stock } from '../../lib/types.ts'
import { Debate, ReadDebate, takeFocus } from './Debate.tsx'
import { Facts, Movement, Row } from './Row.tsx'

export interface Props {
  record: PortfolioRecord
  members: Member[]
  sessions: SessionSummary[]
  market: string
}

const nameOf = ({ name, ticker }: Pick<Stock, 'name' | 'ticker'>) => (name ? companyName(name) : ticker)
/** How the market did while a stock was held. */
const sameDays = (market: string, value: number | null): [string, ReactNode] => [`${market}, same days`, value != null && gain(value)]

/** The debate behind a row: its motion's, or its bill's on the predictions page. */
function Behind({ row, record, members, sessions }: Props & { row: { motion_id: string | null | undefined; bill_id: string | null } }) {
  const motion = record.motions.find(({ id }) => id === row.motion_id)
  return <ReadDebate motion={motion} members={members} billId={row.bill_id} sessions={sessions} />
}

export function Holdings({ summary, ...props }: Props & { summary: Summary }) {
  const { record, market } = props
  const { currency } = record.portfolio
  return (
    <section aria-labelledby="holdings">
      <h2 id="holdings">Holdings</h2>
      <ul>
        {bySize(record.holdings).map((holding) => (
          <li key={`${holding.exchange}:${holding.ticker}`}>
            <Row
              badge={holding.ticker}
              title={nameOf(holding)}
              note={`${share(holding.weight_pct, true)} of portfolio`}
              amount={roundMoney(holding.value, currency)}
              aside={<Movement sum={holding.gain} percent={holding.gain_pct} currency={currency} />}
            >
              {holding.thesis && <p>{opening(holding.thesis)}</p>}
              <Facts
                facts={[
                  ['Paid', money(holding.paid, holding.currency)],
                  ['Now', money(holding.price, holding.currency)],
                  ['Sells at', holding.sell_price != null && money(holding.sell_price, holding.currency)],
                  ['Stops at', holding.stop_price != null && money(holding.stop_price, holding.currency)],
                  ['Last day', holding.last_day && dayName(holding.last_day)],
                  sameDays(market, holding.market_pct),
                ]}
              />
              <Behind {...props} row={{ bill_id: holding.bill_id, motion_id: buyOrder(record.orders, holding)?.motion_id }} />
            </Row>
          </li>
        ))}
        {summary.cash != null && (
          <li>
            <Row
              badge="$"
              title="Cash"
              note={summary.cashShare != null && `${share(summary.cashShare, true)} of portfolio`}
              amount={roundMoney(summary.cash, currency)}
            />
          </li>
        )}
      </ul>
    </section>
  )
}

export function Pending(props: Props) {
  const { orders, motions } = props.record
  const waiting = pendingOrders(orders)
  if (waiting.length === 0) return null
  return (
    <section aria-labelledby="pending">
      <h2 id="pending">Pending orders</h2>
      <ul>
        {waiting.map((order) => {
          const { currency } = order
          const motion = motions.find(({ id }) => id === order.motion_id)
          // Without a motion, the vote was the one on the prediction itself.
          const session = /^\d{4}-\d{2}-\d{2}/.exec((!order.motion_id && order.bill_id) || '')?.[0]
          return (
            <li key={order.id}>
              <Row
                badge={order.ticker}
                title={nameOf(order)}
                note={[isSale(order) ? 'Sell' : 'Buy', order.valid_until && `until ${shortDay(order.valid_until)}`].filter(Boolean).join(' · ')}
                amount={money(order.price, currency)}
                aside={gapWords(order)}
              >
                {order.thesis && <p>{opening(order.thesis)}</p>}
                <Facts
                  facts={[
                    [isSale(order) ? 'Sells at' : 'Buys at', limit(order)],
                    ['Last close', order.last_price != null && money(order.last_price, currency)],
                    order.weight_pct == null ? ['Shares', order.shares] : ['Share', `${share(order.weight_pct)} of the portfolio`],
                    ['Then sells at', order.sell_price != null && money(order.sell_price, currency)],
                    ['Then stops at', order.stop_price != null && money(order.stop_price, currency)],
                    ['Vote', motion ? counts(motion) : session && `From the predictions of ${dayName(session)}`],
                  ]}
                />
                <Behind {...props} row={order} />
              </Row>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Rows to show before the button for the rest. */
const FIRST = 6

export function Activity(props: Props) {
  /** The first of the rows that the button showed, which takes the focus from it. */
  const [from, setFrom] = useState<string>()
  const rows = activity(props.record)
  if (rows.length === 0) return null
  return (
    <section aria-labelledby="activity">
      <h2 id="activity">Activity</h2>
      {[...Map.groupBy(from ? rows : rows.slice(0, FIRST), ({ day }) => day)].map(([day, some]) => (
        <div key={day}>
          <h3>{longDayName(day)}</h3>
          <ul>
            {some.map((event) => (
              <li key={event.id} {...(event.id === from && { tabIndex: -1, ref: takeFocus })}>
                <Happened {...props} event={event} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!from && rows.length > FIRST && (
        <button type="button" className="text-button" onClick={() => setFrom(rows[FIRST].id)}>
          Show all
        </button>
      )}
    </section>
  )
}

function Happened({ event, ...props }: Props & { event: Event }) {
  const { currency } = props.record.portfolio
  switch (event.kind) {
    case 'bought': {
      const { trade, order } = event
      return (
        <Row
          badge={trade.ticker}
          title={`Bought ${nameOf(trade)}`}
          note={`${trade.shares} ${trade.shares === 1 ? 'share' : 'shares'} at ${money(trade.price, trade.currency)}`}
          amount={roundMoney(trade.amount, currency)}
        >
          {order?.thesis && <p>{opening(order.thesis)}</p>}
          <Behind {...props} row={trade} />
        </Row>
      )
    }
    case 'sold': {
      const { trade, sale } = event
      return (
        <Row
          badge={trade.ticker}
          title={`Sold ${nameOf(trade)}`}
          note={soldLabel(trade.why)}
          amount={roundMoney(trade.amount, currency)}
          aside={trade.gain != null && trade.gain_pct != null && <Movement sum={trade.gain} percent={trade.gain_pct} currency={currency} />}
        >
          <Facts
            facts={
              sale
                ? [
                    ['Paid', money(sale.paid, sale.currency)],
                    ['Sold at', money(sale.sold_at, sale.currency)],
                    ['Held', `${shortDay(sale.bought_on)} to ${shortDay(sale.sold_on)}`],
                    sameDays(props.market, sale.market_pct),
                  ]
                : // Only a part was sold, so the holding has no record of its own yet.
                  [
                    ['Shares', trade.shares],
                    ['Sold at', money(trade.price, trade.currency)],
                  ]
            }
          />
          <Behind {...props} row={trade} />
        </Row>
      )
    }
    case 'ended': {
      const { order } = event
      return <Row badge={order.ticker} title={`Order for ${nameOf(order)} ${orderEnd(order.status)}`} note={noteWords(order.note) || orderLabel(order.status)} />
    }
    case 'vote': {
      const { motion } = event
      return (
        <Row badge={motion.ticker ?? '🏛️'} title={motion.title} note={counts(motion)} aside={motionLabel(motion.status)}>
          <Debate motion={motion} members={props.members} />
        </Row>
      )
    }
    case 'report':
      return <Report report={event.report} />
  }
}

/** How the Treasurer sees the portfolio, and whether each holding still makes sense. */
function Report({ report }: { report: Fields }) {
  const health = text(report.health)
  const reviews = list(report.reviews).map(fields)
  return (
    <Row badge={TREASURER.emoji} title={`${TREASURER.name}’s report`} note={noteWords(opening(health, 1))}>
      {health && <p>{withoutCodes(health)}</p>}
      {reviews.length > 0 && (
        <ul className="answer">
          {reviews.map((review, i) => (
            <li key={i}>
              <b>{text(review.ticker)}</b> <span className="quiet">{humanize(text(review.verdict))}</span>
              <small>{withoutCodes(text(review.reason)) || 'No reason was recorded.'}</small>
            </li>
          ))}
        </ul>
      )}
    </Row>
  )
}
