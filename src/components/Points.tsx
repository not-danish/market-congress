import { createContext, useContext, useState, type CSSProperties } from 'react'
import { digest, splitCodes } from '../lib/prose.ts'

interface Sources {
  /** Evidence codes and publishers, in the order the Evidence tab numbers them. */
  items: { code: string; name: string }[]
  open: (code: string) => void
}

/** Lets any text inside the tabs link its evidence codes to the Evidence tab. */
export const SourceContext = createContext<Sources | null>(null)

/** Text whose evidence codes, such as E-US-007, never break across lines. */
function Cited({ words }: { words: string }) {
  return splitCodes(words).map((piece, i) =>
    i % 2 ? (
      <span className="code" key={i}>
        {piece}
      </span>
    ) : (
      piece
    ),
  )
}

/** Recorded text, word for word, with its most telling phrase marked. */
export function Highlight({ words, mark }: { words: string; mark?: { start: number; end: number } | null }) {
  const key = mark === undefined ? digest(words, false).key : mark
  if (!key) return <Cited words={words} />
  return (
    <>
      <Cited words={words.slice(0, key.start)} />
      <mark>
        <Cited words={words.slice(key.start, key.end)} />
      </mark>
      <Cited words={words.slice(key.end)} />
    </>
  )
}

/** Small numbers that open the matching item in the Evidence tab. */
export function SourceLinks({ codes }: { codes: string[] }) {
  const sources = useContext(SourceContext)
  const at = (code: string) => sources?.items.findIndex((item) => item.code === code) ?? -1
  return codes.toSorted((a, b) => at(a) - at(b)).map((code) => {
    const place = at(code)
    if (!sources || place < 0) return <span className="code quiet" key={code}>{` ${code}`}</span>
    const { name } = sources.items[place]
    return (
      <span key={code}>
        {' '}
        <button type="button" className="source" title={name} aria-label={`Source ${place + 1}: ${name}`} onClick={() => sources.open(code)}>
          {place + 1}
        </button>
      </span>
    )
  })
}

interface Props {
  /** One bullet each. */
  items: string[]
  /** Codes to add to each bullet, when they are stored apart from its text. */
  codes?: string[]
  /** Bullets to show before the rest are folded away. */
  first?: number
  empty?: string
}

/** Recorded text as bullets: a key phrase marked in each, the first sentence leading, the rest quieter. */
export function Points({ items, codes = [], first = Infinity, empty = 'Nothing was recorded.' }: Props) {
  const [open, setOpen] = useState(false)
  const all = items.map((item, i) => ({ ...digest(item), extra: codes[i] })).filter(({ words }) => words)
  if (all.length === 0) return <p>{empty}</p>
  // Folding away a single point would save no room.
  const folds = all.length > first + 1
  return (
    <>
      <ul className="points">
        {(folds && !open ? all.slice(0, first) : all).map(({ words, lead, key, codes: cited, extra }, i) => {
          const inLead = key && key.end <= lead ? key : null
          const inRest = key && key.start >= lead ? { start: key.start - lead, end: key.end - lead } : null
          return (
            <li key={i} style={{ '--i': i } as CSSProperties}>
              <Highlight words={words.slice(0, lead)} mark={inLead} />
              {lead < words.length && (
                <span className="rest">
                  <Highlight words={words.slice(lead)} mark={inRest} />
                </span>
              )}
              <SourceLinks codes={extra && !cited.includes(extra) ? [...cited, extra] : cited} />
            </li>
          )
        })}
      </ul>
      {folds && (
        <button type="button" className="text-button fold" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Show fewer points' : `Show ${all.length - first} more points`}
        </button>
      )}
    </>
  )
}
