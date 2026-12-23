import { probability } from '../lib/format.ts'
import { reasonOf } from '../lib/logic.ts'
import type { Vote } from '../lib/types.ts'

/** Text whose evidence codes, such as E-US-007, never break across lines. */
export function Cited({ words }: { words: string }) {
  return words.split(/\b(E-[A-Z]+-\d+)/).map((piece, i) =>
    i % 2 ? (
      <span className="code" key={i}>
        {piece}
      </span>
    ) : (
      piece
    ),
  )
}

/** Why a member voted the way they did, in their own words. */
export function Reason({ vote }: { vote: Vote }) {
  const { kind, words, chance } = reasonOf(vote)
  if (kind === 'none') return <p className="reason quiet">No reason was recorded.</p>
  return (
    <p className="reason">
      {kind === 'theory' && (
        <span className="quiet">Alternate theory{chance != null && `, ${probability(chance)} likely`}: </span>
      )}
      <Cited words={words} />
    </p>
  )
}
