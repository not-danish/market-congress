import { probability } from '../lib/format.ts'
import { reasonOf } from '../lib/logic.ts'
import type { Vote } from '../lib/types.ts'
import { Highlight } from './Points.tsx'

/** Why a member voted the way they did, in their own words. The sources they cite are numbered in the Evidence tab, not here. */
export function Reason({ vote }: { vote: Vote }) {
  const { kind, words, chance } = reasonOf(vote)
  if (kind === 'none') return <p className="reason quiet">No reason was recorded.</p>
  return (
    <p className="reason">
      {kind === 'theory' && (
        <span className="quiet">Alternate theory{chance != null && `, ${probability(chance)} likely`}: </span>
      )}
      <Highlight words={words} />
    </p>
  )
}
