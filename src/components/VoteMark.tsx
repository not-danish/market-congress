import type { SVGProps } from 'react'
import { voteKind, voteLabel, type VoteKind } from '../lib/labels.ts'

const PATHS: Record<VoteKind, string> = {
  for: 'M4 10.5 8.2 15 16 5.5',
  void: 'M10 3.5A6.5 6.5 0 1 0 10 16.5 6.5 6.5 0 1 0 10 3.5M5.5 14.5 14.5 5.5',
  against: 'M5 5 15 15M15 5 5 15',
  change: 'M4 16 5 12 13 4 16 7 8 15Z',
  present: 'M4 10H16',
  absent: 'M10 9.5V10.5',
  rank1: 'M7 6.5 10.5 4V16',
  rank2: 'M6 7C6 3 14 3 14 7 14 10 6 12 6 16H14.5',
  rank3: 'M6 5.5C9 2.5 14 4 13.5 7 13 10 9 9.5 9 9.5 9 9.5 14.5 9.5 14 13 13.5 17 7.5 17 5.5 14',
  other: 'M7 7C7 3 13.5 3.5 13.5 7 13.5 9.5 10 9.5 10 12.5M10 15.5V16',
  none: '',
}

/** The icon for a vote. Its colour and pattern come from the data-kind around it. */
export function VoteIcon({ kind, ...rest }: { kind: VoteKind } & SVGProps<SVGSVGElement>) {
  return (
    <svg className="icon" viewBox="0 0 20 20" aria-hidden="true" {...rest}>
      <path d={PATHS[kind]} />
    </svg>
  )
}

/** The seat's own mark, small, for use beside a label. */
export function Chip({ vote }: { vote: string }) {
  const kind = voteKind(vote)
  return (
    <span className="chip" data-kind={kind}>
      <VoteIcon kind={kind} />
    </span>
  )
}

/** Mark and label together, for use in text. */
export function VoteMark({ vote }: { vote: string }) {
  return (
    <span className="vote-mark">
      <Chip vote={vote} />
      <b>{voteLabel(vote)}</b>
    </span>
  )
}
