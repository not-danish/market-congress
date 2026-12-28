import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { axis, keepApart, spread, stretches } from '../../lib/chart.ts'
import { axisDay, dayName, gain, longDayName } from '../../lib/format.ts'
import { standing } from '../../lib/portfolio.ts'
import type { PortfolioDay } from '../../lib/types.ts'

/** Room for the lines' names on the right and for the dates below. */
const EDGE = { top: 12, right: 90, bottom: 30 }
/** The height of a name with its figure under it. */
const LABEL = 44
/** With only a few days, each one gets a dot. */
const FEW = 12

interface Props {
  days: PortfolioDay[]
  market: string
}

/** The portfolio's gain against the market's, day by day. */
export function Chart({ days, market }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const [at, setAt] = useState<number>()
  useLayoutEffect(() => {
    const own = box.current!
    const measure = () => setSize({ width: own.clientWidth, height: own.clientHeight })
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(own)
    return () => watcher.disconnect()
  }, [])

  const last = days.length - 1
  const own = days.map((day) => day.gain_pct)
  const other = days.map((day) => day.market_pct)
  const { low, high, ticks, digits } = axis([...own, ...other.filter((value) => value != null)], height < 300 ? 4 : 5)
  const tickLabel = (tick: number) => `${tick > 0 ? '+' : tick < 0 ? '−' : ''}${Math.abs(tick).toFixed(tick ? digits : 0)}%`
  const left = 10 + 9 * Math.max(...ticks.map((tick) => tickLabel(tick).length))
  const [right, bottom] = [width - EDGE.right, height - EDGE.bottom]
  const x = (i: number) => left + ((right - left) * i) / last
  const y = (value: number) => bottom - ((bottom - EDGE.top) * (value - low)) / (high - low)
  const lines = [
    { id: 'market', name: market, values: other },
    { id: 'own', name: 'Congress', values: own },
  ].map((line) => ({ ...line, latest: line.values.findLast((value) => value != null) ?? null, runs: stretches(line.values) }))
  const [ownAt, marketAt] = keepApart(y(own[last]), y(lines[0].latest ?? own[last]), LABEL, EDGE.top + 14, bottom - 18)
  const long = Date.parse(days[last].day) - Date.parse(days[0].day) > 300 * 86_400_000

  const words = (i: number) => {
    const other = days[i].market_pct
    const now = other == null ? null : standing(days[i].gain_pct - other)
    return { own: gain(days[i].gain_pct), market: gain(other), now: now?.words ?? 'difference not known' }
  }
  const spoken = (i: number) => {
    const { own, market: other, now } = words(i)
    return `${longDayName(days[i].day)}: Congress ${own}, ${market} ${other}, ${now}`
  }

  const point = (event: PointerEvent) => {
    const from = box.current!.getBoundingClientRect().left
    setAt(Math.max(0, Math.min(last, Math.round(((event.clientX - from - left) / (right - left)) * last))))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const from = at ?? last
    const next = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: last }[event.key]
    if (event.key === 'Escape') setAt(undefined)
    if (next === undefined) return
    event.preventDefault()
    setAt(Math.max(0, Math.min(last, next)))
  }

  const shown = at !== undefined && at <= last ? at : undefined
  const hint = matchMedia('(hover: hover)').matches ? 'Point at a day to see its figures.' : 'Drag along the chart to see any day.'
  return (
    <figure className="chart">
      <figcaption className="readout" data-day={shown === undefined ? undefined : days[shown].day}>
        {shown === undefined ? (
          <span>
            <b>Gain since the start</b> <span className="quiet">{hint}</span>
          </span>
        ) : (
          <span style={{ '--at': x(shown) / width } as CSSProperties} aria-hidden="true">
            <b>{dayName(days[shown].day)}</b>
            <span>
              Congress <b>{words(shown).own}</b>
            </span>
            <span className="quiet">
              {market} <b>{words(shown).market}</b>
            </span>
            <span>{words(shown).now}</span>
          </span>
        )}
      </figcaption>
      <div
        ref={box}
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label={`Gain by day, Congress against the ${market}`}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={shown ?? last}
        aria-valuetext={spoken(shown ?? last)}
        onKeyDown={onKeyDown}
        onFocus={(event) => event.target.matches(':focus-visible') && setAt((old) => old ?? last)}
        onBlur={() => setAt(undefined)}
        onPointerDown={point}
        onPointerMove={(event) => (event.pointerType === 'mouse' || event.buttons > 0) && point(event)}
        // A finger leaves the chart whenever it lifts, so its day stays up until something else is touched.
        onPointerLeave={(event) => event.pointerType === 'mouse' && setAt(undefined)}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            {ticks.map((tick) => (
              <g key={tick} className={tick === 0 ? 'zero' : 'rule'}>
                <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
                <text x={left - 10} y={y(tick) + 5} textAnchor="end">
                  {tickLabel(tick)}
                </text>
              </g>
            ))}
            {spread(days.length, Math.min(6, Math.floor((right - left) / 84) + 1)).map((i) => (
              <text key={i} x={x(i)} y={height - 6} textAnchor="middle">
                {axisDay(days[i].day, long)}
              </text>
            ))}
            {shown !== undefined && <line className="here" x1={x(shown)} x2={x(shown)} y1={EDGE.top} y2={bottom} />}
            {lines.map(({ id, values, runs }) => (
              <g key={id} className={`line-${id}`}>
                {runs.map((run) => (
                  <path key={run[0]} d={`M${run.map((i) => `${x(i).toFixed(1)} ${y(values[i]!).toFixed(1)}`).join('L')}`} />
                ))}
                {runs.flat().map(
                  (i) =>
                    (days.length <= FEW || i === last || i === shown || runs.some((run) => run.length === 1 && run[0] === i)) && (
                      <circle key={i} cx={x(i)} cy={y(values[i]!)} r={i === shown ? 6 : id === 'own' ? 4 : 3} />
                    ),
                )}
              </g>
            ))}
            {lines.map(({ id, name, values }) => (
              <text key={id} className={`name-${id}`} x={right + 14} y={(id === 'own' ? ownAt : marketAt) - 4}>
                {name}
                <tspan x={right + 14} dy="20">
                  {gain(values[last])}
                </tspan>
              </text>
            ))}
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
            {days.map(({ day }, i) => (
              <tr key={day}>
                <th scope="row">{longDayName(day)}</th>
                <td>{words(i).own}</td>
                <td>{words(i).market}</td>
                <td>{words(i).now}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
