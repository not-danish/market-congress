import { useId, useState, type ReactNode } from 'react'
import { closeOf, dayName, gain, longDayName, roundMoney, share, today, weekdayOf } from '../../lib/format.ts'
import { change, periods, versus, type Summary } from '../../lib/portfolio.ts'
import type { Portfolio, PortfolioDay } from '../../lib/types.ts'
import { Chart } from './Chart.tsx'
import { Movement } from './Row.tsx'

interface Props {
  portfolio: Portfolio
  days: PortfolioDay[]
  summary: Summary
  market: string
}

/** What the portfolio is worth and how that compares, at the last close or on the day pointed at in the chart. */
export function Worth({ portfolio, days, summary, market }: Props) {
  const { currency, starts_on: startsOn } = portfolio
  const [chosen, setChosen] = useState('All')
  const [at, setAt] = useState<number>()
  const [open, setOpen] = useState(false)
  const id = useId()

  const last = days.length - 1
  const ranges = periods(days, startsOn)
  const period = ranges.find(({ name }) => name === chosen) ?? ranges.at(-1)!
  // Loading the evening's results can change which days there are.
  const day = at !== undefined && at >= period.from && at <= last ? at : undefined
  const { money, own, lead } = change(days, period.from, day ?? last)
  return (
    <>
      <p className="worth">{roundMoney(days[day ?? last].value, currency)}</p>
      <button type="button" className="gain opens" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <b>
          <Movement sum={money} percent={own} currency={currency} />
        </b>{' '}
        {day === undefined ? period.words : `by ${dayName(days[day].day)}`}
        <span className="visually-hidden">. More figures</span>
      </button>
      <p className="versus">{versus(lead, market)}</p>
      <div id={id} hidden={!open}>
        <Figures portfolio={portfolio} days={days} summary={summary} market={market} />
      </div>
      <Chart days={days} from={period.from} at={day} market={market} onPoint={setAt} />
      <div className="under">
        {ranges.length > 1 && (
          <div className="ranges" role="group" aria-label="Period">
            {ranges.map(({ name }) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === period.name}
                onClick={() => {
                  setChosen(name)
                  setAt(undefined)
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <p>At {weekdayOf(days[last].day)}’s close</p>
      </div>
    </>
  )
}

/** Before the first trading day: the money it starts with, and when. */
export function Soon({ portfolio: { currency, starting_cash: cash, starts_on: startsOn } }: { portfolio: Portfolio }) {
  return (
    <>
      <p className="worth">{roundMoney(cash, currency)}</p>
      <p className="versus">
        {startsOn < today() ? 'Started' : 'Starts'} on {longDayName(startsOn)}
      </p>
    </>
  )
}

function Figures({ portfolio, days, summary, market }: Props) {
  const { invested, cash, worstDrop, stocks, stocksMarket } = summary
  const last = days.length - 1
  const latest = change(days, last - 1, last)
  const rows: [name: string, value: ReactNode][] = [
    [weekdayOf(days[last].day), `${gain(latest.own)}, ${market} ${gain(latest.market)}`],
    ['Invested', invested != null && `${share(invested)}${cash == null ? '' : `, with ${roundMoney(cash, portfolio.currency)} in cash`}`],
    ['Worst drop', worstDrop ? `${gain(-Math.abs(worstDrop))} from a high` : 'None yet'],
    [
      'Stocks it bought',
      stocks != null && `${gain(stocks)} on average${stocksMarket == null ? '' : `, ${market} ${gain(stocksMarket)} over the same days`}`,
    ],
    ['As of', closeOf(days[last].day)],
  ]
  return (
    <dl className="figures">
      {rows.map(
        ([name, value]) =>
          value && (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ),
      )}
    </dl>
  )
}
