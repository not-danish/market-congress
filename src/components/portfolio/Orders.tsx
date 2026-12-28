import { useOpen } from '../../hooks/useOpen.ts'
import { conviction, dayName, gain, money, share } from '../../lib/format.ts'
import { orderLabel } from '../../lib/labels.ts'
import { gapWords, orderTitle, sentence, sortOrders } from '../../lib/portfolio.ts'
import { billLink } from '../../lib/route.ts'
import type { Order, SessionSummary } from '../../lib/types.ts'
import { Part, Rows } from '../Panel.tsx'
import { BillLink, Entry, Thesis, useFold } from './parts.tsx'

interface Props {
  orders: Order[]
  sessions: SessionSummary[]
  /** Opens a motion further down the page, if it is there. */
  onOpenMotion: (id: string) => void
  hasMotion: (id: string) => boolean
}

const isSale = (order: Order) => order.side === 'SELL'

/** The days on which an order can fill. */
function waits({ valid_from: from, valid_until: until }: Order) {
  if (!until) return ''
  return from && from !== until ? `Can fill from ${dayName(from)} to ${dayName(until)}` : `Can fill until ${dayName(until)}`
}

export function Orders({ orders, sessions, onOpenMotion, hasMotion }: Props) {
  const { open, set } = useOpen()
  const { waiting, unfilled } = sortOrders(orders)
  const [shown, more] = useFold(unfilled.length, 5)
  return (
    <>
      {waiting.length === 0 && <p>No orders are waiting. Congress votes again after the next close.</p>}
      <ul className="lines">
        {waiting.map((order) => (
          <Entry
            key={order.id}
            open={open.has(order.id)}
            onToggle={() => set(order.id)}
            summary={
              <>
                <span className="say-so">
                  <b>{orderTitle(order)}.</b>{' '}
                  {order.last_price != null && <span className="quiet">It closed at {money(order.last_price, order.currency)}.</span>}
                  <small>{[waits(order), !isSale(order) && order.weight_pct != null && `${share(order.weight_pct)} of the portfolio`].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="outcome">{gapWords(order)}</span>
              </>
            }
          >
            <div className="column">
              <Part heading="h3" title="Why">
                <Thesis words={order.thesis} />
              </Part>
            </div>
            <div className="column">
              <Part heading="h3" title={isSale(order) ? 'The order' : 'If it’s bought'}>
                <Rows
                  rows={[
                    ['Company', order.name],
                    ['Shares', order.shares],
                    ['Sell price', order.sell_price != null && money(order.sell_price, order.currency)],
                    ['Stop', order.stop_price != null && money(order.stop_price, order.currency)],
                    ['Last day', order.last_day && dayName(order.last_day)],
                    ['Expected', order.expected_pct != null && gain(order.expected_pct)],
                    ['Conviction', order.conviction != null && conviction(order.conviction)],
                    ['Bill', billLink(order.bill_id, sessions) && <BillLink id={order.bill_id} sessions={sessions} />],
                    [
                      'Vote',
                      order.motion_id && hasMotion(order.motion_id) && (
                        <button type="button" className="text-button" onClick={() => onOpenMotion(order.motion_id!)}>
                          See how Congress voted
                        </button>
                      ),
                    ],
                  ]}
                />
              </Part>
            </div>
          </Entry>
        ))}
      </ul>
      {unfilled.length > 0 && (
        <div className="missed">
          <h3>Orders that didn’t fill</h3>
          <ul className="lines">
            {unfilled.slice(0, shown).map((order) => (
              <li key={order.id} className="entry entry-row">
                <span className="say-so">
                  <b>{orderTitle(order)}</b>
                  <small>{[order.closed_on && dayName(order.closed_on), sentence(order.note)].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="outcome">{orderLabel(order.status)}</span>
              </li>
            ))}
          </ul>
          {more}
        </div>
      )}
    </>
  )
}
