import { useState, type ComponentProps, type ReactNode } from 'react'
import { gain, settled } from '../../lib/format.ts'
import { withoutCodes, sentences } from '../../lib/prose.ts'
import { billLink } from '../../lib/route.ts'
import type { SessionSummary } from '../../lib/types.ts'
import { Arrow } from '../Direction.tsx'
import { Points } from '../Points.tsx'

/** A part of the page: its name and a word about it on the left, the thing itself on the right. */
export function Section({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="wrap" aria-labelledby={id}>
      <div className="cols section">
        <div className="about">
          <h2 id={id}>{title}</h2>
          {note && <div className="quiet">{note}</div>}
        </div>
        <div className="view">{children}</div>
      </div>
    </section>
  )
}

/** A gain or a loss: the site's arrow, then the sign and the figure. */
export function Change({ value }: { value: number | null }) {
  const shown = settled(value ?? 0)
  return (
    <span className="change">
      {shown !== 0 && <Arrow value={shown > 0 ? 'UP' : 'DOWN'} />}
      {gain(value)}
    </span>
  )
}

/** One figure in a row. Its label shows on a phone, and is there for screen readers when a heading above does that job. */
export function Cell({ label, children, ...rest }: { label: string; children: ReactNode } & ComponentProps<'span'>) {
  return (
    <span className="cell" {...rest}>
      <small>{label} </small>
      <span>{children}</span>
    </span>
  )
}

interface EntryProps extends ComponentProps<'li'> {
  open: boolean
  onToggle: () => void
  summary: ReactNode
}

/** A row that opens to show what is behind it. */
export function Entry({ open, onToggle, summary, children, ...rest }: EntryProps) {
  return (
    <li className="entry" data-open={open || undefined} {...rest}>
      <button type="button" className="entry-row" aria-expanded={open} onClick={onToggle}>
        {summary}
        <i aria-hidden="true" />
      </button>
      {open && <div className="panel">{children}</div>}
    </li>
  )
}

/** The first few of a long list, and a button for the rest. `atLeast` keeps an open row in view. */
export function useFold(length: number, first: number, atLeast = 0) {
  const [all, setAll] = useState(false)
  const shown = all ? length : Math.max(first, atLeast)
  const button = length > first && (
    <button type="button" className="text-button more-rows" aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? 'Show fewer' : `Show all ${length}`}
    </button>
  )
  return [shown, button] as const
}

/** A thesis as bullets. Its evidence is with the bill, so the codes have nothing to point to here. */
export const Thesis = ({ words }: { words: string | null }) => <Points items={sentences(withoutCodes(words ?? ''))} />

/** A link to the bill on the predictions page, if its session is public. */
export function BillLink({ id, sessions, children }: { id: string | null; sessions: SessionSummary[]; children?: ReactNode }) {
  const link = billLink(id, sessions)
  return link && <a href={link.href}>{children ?? `Read bill ${link.bill}`}</a>
}
