import { useId, useState, type ReactNode } from 'react'
import { movement } from '../../lib/portfolio.ts'

/** A gain or a loss, in green or red but never without its sign. */
export function Movement({ sum, percent, currency }: { sum: number; percent: number; currency: string }) {
  const { words, way } = movement(sum, percent, currency)
  return <span className={way}>{words}</span>
}

/** Names and figures, two to a line. One without a figure is left out. */
export function Facts({ facts }: { facts: [name: string, value: ReactNode][] }) {
  return (
    <dl className="facts">
      {facts.map(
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

interface Props {
  /** A ticker, or a sign for a row about no stock in particular. */
  badge: string
  title: string
  note?: ReactNode
  amount?: string
  aside?: ReactNode
  /** What the row opens. Without it, the row is only a line. */
  children?: ReactNode
}

/** The one row that every list uses: a badge, two lines on the left and up to two on the right. */
export function Row({ badge, title, note, amount, aside, children }: Props) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const face = (
    <>
      <span className="badge" aria-hidden={!/[A-Z]/.test(badge) || undefined} data-long={badge.length > 5 || undefined}>
        {badge}
      </span>
      <span>
        <b>{title}</b>
        {note && <small>{note}</small>}
      </span>
      {(amount || aside) && (
        <span className="much">
          {amount && <b>{amount}</b>}
          {aside && <small>{aside}</small>}
        </span>
      )}
    </>
  )
  if (!children) return <div className="face">{face}</div>
  return (
    <>
      <button type="button" className="face" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        {face}
      </button>
      {open && (
        <div className="opened" id={id}>
          {children}
        </div>
      )}
    </>
  )
}
