import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { keepApart, stretches } from '../../lib/chart.ts'
import { gain, longDayName } from '../../lib/format.ts'
import { change, versus } from '../../lib/portfolio.ts'
import type { PortfolioDay } from '../../lib/types.ts'

/** Room on the right for the lines' names, and above and below for their ends. */
const NAMES = 80
const EDGE = 10
/** The height of a name. */
const LINE = 20

interface Props {
  days: PortfolioDay[]
  /** The close that both lines start from. */
  from: number
  /** The day being looked at, if any. */
  at: number | undefined
  market: string
  onPoint: (day: number | undefined) => void
}

/** Congress against the market. The day pointed at goes to the figures above, so nothing pops up here. */
export function Chart({ days, from, at, market, onPoint }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const own = box.current!
    const measure = () => setSize({ width: own.clientWidth, height: own.clientHeight })
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(own)
    return () => watcher.disconnect()
  }, [])

  const last = days.length - 1
  const here = at ?? last
  const right = width - NAMES
  const gains = days.slice(from).map((_, i) => change(days, from, from + i))
  const [own, other] = [gains.map((each) => each.own), gains.map((each) => each.market)]
  const all = [...own, ...other.filter((value) => value != null)]
  const [low, high] = [Math.min(...all), Math.max(...all)]
  const x = (i: number) => (i * right) / (last - from)
  // Without a least span, a lead of a hundredth of a point would fill the chart.
  const y = (value: number) => EDGE + ((height - 2 * EDGE) * (high - value)) / Math.max(high - low, 0.5)
  const path = (values: (number | null)[]) =>
    stretches(values)
      // The last bit moves nowhere: it makes a dot of a day on its own.
      .map((run) => `M${run.map((i) => `${x(i).toFixed(1)} ${y(values[i]!).toFixed(1)}`).join('L')}h0`)
      .join('')
  const marketEnd = other.findLast((value) => value != null)
  const [ownAt, marketAt] = keepApart(y(own.at(-1)!), y(marketEnd ?? 0), LINE, EDGE, height - EDGE)

  const spoken = (i: number, { own, market: other, lead }: ReturnType<typeof change>) =>
    `${longDayName(days[i].day)}: Congress ${gain(own)}, ${market} ${gain(other)}, ${versus(lead, market)}`

  const point = (event: PointerEvent) => {
    const { left } = box.current!.getBoundingClientRect()
    onPoint(from + Math.max(0, Math.min(last - from, Math.round(((event.clientX - left) / right) * (last - from)))))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onPoint(undefined)
    const next = { ArrowLeft: here - 1, ArrowDown: here - 1, ArrowRight: here + 1, ArrowUp: here + 1, Home: from, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    onPoint(Math.max(from, Math.min(last, next)))
  }

  return (
    <>
      <div
        ref={box}
        className="chart"
        role="slider"
        tabIndex={0}
        aria-label={`Gain by day, Congress against the ${market}`}
        aria-valuemin={from}
        aria-valuemax={last}
        aria-valuenow={here}
        aria-valuetext={spoken(here, gains[here - from])}
        onKeyDown={onKeyDown}
        onBlur={() => onPoint(undefined)}
        onPointerDown={point}
        onPointerMove={(event) => (event.pointerType === 'mouse' || event.buttons > 0) && point(event)}
        // A finger that lifts leaves the chart too, so both bring back the latest close.
        onPointerLeave={() => onPoint(undefined)}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            <line className="start" x1={0} x2={right} y1={y(0)} y2={y(0)} />
            {at !== undefined && <line className="here" x1={x(at - from)} x2={x(at - from)} y1={0} y2={height} />}
            <path className="market" d={path(other)} />
            <path className="own" d={path(own)} />
            <circle cx={x(here - from)} cy={y(own[here - from])} r={5.5} />
            <text className="own" x={right + 14} y={ownAt + 5}>
              Congress
            </text>
            {marketEnd != null && (
              <text x={right + 14} y={marketAt + 5}>
                {market}
              </text>
            )}
          </svg>
        )}
      </div>
      <div className="visually-hidden">
        <table>
          <caption>Gain since the start, by day</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Congress</th>
              <th scope="col">{market}</th>
              <th scope="col">Difference</th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ day, gain_pct, market_pct }) => (
              <tr key={day}>
                <th scope="row">{longDayName(day)}</th>
                <td>{gain(gain_pct)}</td>
                <td>{gain(market_pct)}</td>
                <td>{versus(market_pct == null ? null : gain_pct - market_pct, market)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
