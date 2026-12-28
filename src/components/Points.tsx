import { createContext, useContext, useState, type CSSProperties } from 'react'
import { digest, nameCodes, point, withoutCodes } from '../lib/prose.ts'

interface Sources {
  /** Evidence codes and publishers, in the order the Evidence tab numbers them. */
  items: { code: string; name: string }[]
  open: (code: string) => void
}

/** Lets any text inside the tabs link its evidence codes to the Evidence tab. */
export const SourceContext = createContext<Sources | null>(null)

/** Finds the number that the Evidence tab gives a code, or 0 if the code has no source there. */
function useNumbers() {
  const sources = useContext(SourceContext)
  return (code: string) => (sources?.items.findIndex((item) => item.code === code) ?? -1) + 1
}

/** Words with one phrase marked, if it has one. */
function Marked({ words, mark }: { words: string; mark: { start: number; end: number } | null }) {
  if (!mark) return words
  return (
    <>
      {words.slice(0, mark.start)}
      <mark>{words.slice(mark.start, mark.end)}</mark>
      {words.slice(mark.end)}
    </>
  )
}

/** Recorded text with its most telling phrase marked, for places where its evidence codes would lead nowhere. */
export function Highlight({ words }: { words: string }) {
  const { words: shown, key } = digest(withoutCodes(words))
  return <Marked words={shown} mark={key} />
}

/** Small numbers that open the matching item in the Evidence tab. A code without a source is left out. */
export function SourceLinks({ codes }: { codes: string[] }) {
  const sources = useContext(SourceContext)
  const numberOf = useNumbers()
  return codes
    .map((code) => ({ code, number: numberOf(code) }))
    .filter(({ number }) => number > 0)
    .sort((a, b) => a.number - b.number)
    .map(({ code, number }) => {
      const { name } = sources!.items[number - 1]
      return (
        <span key={code}>
          {' '}
          <button type="button" className="source" title={name} aria-label={`Source ${number}: ${name}`} onClick={() => sources!.open(code)}>
            {number}
          </button>
        </span>
      )
    })
}

/** A line of recorded text, followed by the numbers of the sources it cites. */
export function Cited({ words }: { words: string }) {
  const { words: shown, codes } = point(nameCodes(words, useNumbers()))
  return (
    <>
      {shown}
      <SourceLinks codes={codes} />
    </>
  )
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
  const numberOf = useNumbers()
  const all = items.map((item, i) => ({ ...digest(nameCodes(item, numberOf)), extra: codes[i] })).filter(({ words }) => words)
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
              <Marked words={words.slice(0, lead)} mark={inLead} />
              {lead < words.length && (
                <span className="rest">
                  <Marked words={words.slice(lead)} mark={inRest} />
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
