import type { ReactNode } from 'react'
import { text, webUrl, type Fields } from '../lib/parse.ts'
import { Highlight } from './Points.tsx'

/** A titled piece of a panel. On the portfolio page, a panel sits under a section's own h2. */
export function Part({ title, heading: Title = 'h2', children }: { title: string; heading?: 'h2' | 'h3' | 'h4'; children: ReactNode }) {
  return (
    <div className="part">
      <Title>{title}</Title>
      {children}
    </div>
  )
}

/** Name and value rows. Rows without a value are left out. */
export function Rows({ rows }: { rows: [name: string, value: ReactNode][] }) {
  return (
    <dl className="rows">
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

interface ExhibitProps {
  item: Fields
  number: number
  /** Whether a numbered link asked for this one. It then takes the focus as it appears. */
  wanted?: boolean
}

const arrive = (element: HTMLElement | null) => {
  element?.focus({ preventScroll: true })
  element?.scrollIntoView({ block: 'center' })
}

/** One piece of evidence: the claim, and where it comes from. */
export function Exhibit({ item, number, wanted }: ExhibitProps) {
  const url = webUrl(item.url)
  const source = text(item.source) || 'Source'
  return (
    <div className="exhibit" data-number={number} {...(wanted && { ref: arrive, tabIndex: -1, 'data-wanted': true })}>
      <p>
        <span className="visually-hidden">Source {number}: </span>
        <Highlight words={text(item.claim) || 'No description.'} />
      </p>
      <small>
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer nofollow">
            {source}
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : (
          source
        )}
        {text(item.as_of) && `, ${text(item.as_of).slice(0, 10)}`}
        {text(item.id) && (
          <>
            , <span className="code">{text(item.id)}</span>
          </>
        )}
      </small>
    </div>
  )
}
