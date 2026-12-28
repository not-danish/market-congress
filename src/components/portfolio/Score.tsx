import type { ReactNode } from 'react'
import { closeOf, gain, roundMoney, settled, share } from '../../lib/format.ts'
import { standing, startWords, type Summary } from '../../lib/portfolio.ts'
import type { Portfolio } from '../../lib/types.ts'
import { Rows } from '../Panel.tsx'
import { Change } from './parts.tsx'

interface Props {
  portfolio: Portfolio
  summary: Summary
  market: string
  /** Marks made-up data on the dev server. */
  tag: ReactNode
}

/** The answer in one line, then the two gains it comes from. */
export function Score({ portfolio, summary, market, tag }: Props) {
  const { currency } = portfolio
  const { value, own, ahead, invested, cash, worstDrop, stocks, stocksMarket } = summary
  const now = standing(ahead)
  const change = settled(summary.gain ?? 0)
  return (
    <>
      <div className="head">
        <h1>
          {!now ? (
            'Congress against the market'
          ) : (
            <>
              Congress is <mark>{now.words}</mark> {{ ahead: 'of', behind: '', level: 'with' }[now.place]} the market
            </>
          )}
        </h1>
        {tag}
      </div>
      <dl className="duel">
        <div>
          <dt>Congress</dt>
          <dd>
            <Change value={own} />
          </dd>
        </div>
        <div>
          <dt>{market}</dt>
          <dd>
            <Change value={summary.market} />
          </dd>
        </div>
      </dl>
      <div className="facts">
        <Rows
          rows={[
            ['Worth', value != null && `${roundMoney(value, currency)}${change ? `, ${change > 0 ? 'up' : 'down'} ${roundMoney(Math.abs(change), currency)}` : ''}`],
            ['Invested', invested != null && `${share(invested)}${cash == null ? '' : `, with ${roundMoney(cash, currency)} in cash`}`],
            ['Worst drop', worstDrop ? `${gain(-Math.abs(worstDrop))} from a high` : null],
            ['As of', closeOf(portfolio.as_of)],
          ]}
        />
        {stocks != null && stocksMarket != null && (
          <p className="quiet">
            {invested != null && invested < 50 && 'Most of the money is still in cash. '}
            The stocks it bought made {gain(stocks)} on average, against {gain(stocksMarket)} for the {market} over the same days.
          </p>
        )}
      </div>
    </>
  )
}

/** Before the first trading day there is no score yet, so this says when there will be. */
export function Soon({ portfolio, market, waiting, tag }: Omit<Props, 'summary'> & { waiting: number }) {
  return (
    <>
      <div className="head">
        <h1>
          The portfolio starts <span>{startWords(portfolio.starts_on)}</span>
        </h1>
        {tag}
      </div>
      <p className="stake">
        <b>{roundMoney(portfolio.starting_cash, portfolio.currency)}</b> of pretend money
      </p>
      <div className="facts">
        <Rows
          rows={[
            ['Goal', `Gain more than the ${market}`],
            ['Orders', waiting > 0 ? `${waiting} waiting for their price` : 'None yet'],
            ['Results', 'Added after each evening’s session, from about 6:15 PM Toronto time'],
          ]}
        />
      </div>
    </>
  )
}
