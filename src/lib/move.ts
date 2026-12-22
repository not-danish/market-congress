import { fields, number, range } from './parse.ts'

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
export function expectedMove(billData: unknown): Move {
  const { congress, judge } = moves(billData)
  return {
    move: judge?.move ?? congress.move,
    range: judge?.range ?? congress.range,
    probability: judge?.probability ?? congress.probability,
  }
}
