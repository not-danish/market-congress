import { fields, number, range } from './parse.ts'
import type { Bill } from './types.ts'

export interface Move {
  move: number | null
  range: [number, number] | null
  probability: number | null
}

/** What the bill itself claims, and what the Chief Justice made of it if it got that far. */
export function moves(billData: unknown): { congress: Move; judge: Move | null } {
  const claim = fields(fields(billData).claim)
  const judge = fields(fields(billData).judge)
  const congress = {
    move: number(claim.base_move_pct),
    range: range(claim.range_pct),
    probability: number(claim.p_direction),
  }
  const ruled = { move: number(judge.base_move_pct), range: range(judge.range_pct), probability: number(judge.p) }
  return { congress, judge: ruled.move == null && !ruled.range ? null : ruled }
}

/** The published figure: the Chief Justice's where there is one, as in the emailed briefing. */
function expectedMove(billData: unknown): Move {
  const { congress, judge } = moves(billData)
  return {
    move: judge?.move ?? congress.move,
    range: judge?.range ?? congress.range,
    probability: judge?.probability ?? congress.probability,
  }
}

export interface Outlook {
  /** The chance that Congress is right. */
  chance: number | null
  right: number | null
  wrong: number | null
  best: number | null
  /** What all of it comes to on average, which can be a loss. */
  average: number | null
}

/** A move read from the side that Congress took: for a fall, the top of the range is the losing end. */
export function weigh(direction: string | null, { move, range, probability }: Move): Outlook {
  const [wrong, best] = (direction === 'DOWN' ? range?.toReversed() : range) ?? [null, null]
  const known = probability != null && move != null && wrong != null
  return { chance: probability, right: move, wrong, best, average: known ? probability * move + (1 - probability) * wrong : null }
}

/** The published figures of a prediction, in the words of the emailed briefing. */
export function outlook({ direction, probability, data }: Pick<Bill, 'direction' | 'probability' | 'data'>): Outlook {
  const expected = expectedMove(data)
  return weigh(direction, { ...expected, probability: probability ?? expected.probability })
}
