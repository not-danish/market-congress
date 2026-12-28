// The sums behind the chart, in plain numbers so that they can be tested.

/** Moves two labels apart until there is `gap` between them, inside the room there is. The first stays on top in a tie. */
export function keepApart(first: number, second: number, gap: number, top: number, bottom: number): [number, number] {
  const onTop = first <= second
  let [upper, lower] = onTop ? [first, second] : [second, first]
  const short = gap - (lower - upper)
  if (short > 0) [upper, lower] = [upper - short / 2, lower + short / 2]
  if (upper < top) [upper, lower] = [top, Math.max(lower, top + gap)]
  if (lower > bottom) [upper, lower] = [Math.min(upper, bottom - gap), bottom]
  return onTop ? [upper, lower] : [lower, upper]
}

/** The unbroken stretches of a series. A day without a figure ends one, so no line is drawn through it. */
export function stretches(values: (number | null)[]): number[][] {
  const found: number[][] = []
  let open: number[] | undefined
  values.forEach((value, i) => {
    if (value == null) open = undefined
    else if (open) open.push(i)
    else found.push((open = [i]))
  })
  return found
}
