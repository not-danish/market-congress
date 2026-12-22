import { voteKind, voteLabel, type VoteKind } from '../lib/labels.ts'

const PATHS: Partial<Record<VoteKind, string>> = {
  for: 'M4 10.5 8.2 15 16 5.5',
  void: 'M10 3.5A6.5 6.5 0 1 0 10 16.5 6.5 6.5 0 1 0 10 3.5M5.5 14.5 14.5 5.5',
  against: 'M5 5 15 15M15 5 5 15',
  change: 'M4 16 5 12 13 4 16 7 8 15ZM11.5 5.5 14.5 8.5',
  present: 'M4 10H16',
  absent: 'M10 9.5V10.5',
  rank1: 'M7 6.5 10.5 4V16',
  rank2: 'M6 7C6 3 14 3 14 7 14 10 6 12 6 16H14.5',
  rank3: 'M6 5.5C9 2.5 14 4 13.5 7 13 10 9 9.5 9 9.5 9 9.5 14.5 9.5 14 13 13.5 17 7.5 17 5.5 14',
  other: 'M7 7C7 3 13.5 3.5 13.5 7 13.5 9.5 10 9.5 10 12.5M10 15.5V16',
}

/** The icon for a vote. Its colour and pattern come from the data-kind around it. */
export function VoteIcon({ kind }: { kind: VoteKind }) {
  const path = PATHS[kind]
  return path ? (
    <svg className="vote-icon" viewBox="0 0 20 20" aria-hidden="true">
      <path d={path} />
    </svg>
  ) : null
}

/** Icon and label together, for use in text. */
export function VoteMark({ vote, count }: { vote: string; count?: number }) {
  const kind = voteKind(vote)
  return (
    <span className="vote-mark">
      <span className="chip" data-kind={kind}>
        <VoteIcon kind={kind} />
      </span>
      {voteLabel(vote)}
      {count !== undefined && <b>{count}</b>}
    </span>
  )
}
