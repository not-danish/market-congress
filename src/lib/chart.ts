// The sums behind the chart, in plain numbers so that they can be tested.

/** A percent axis that includes zero, with ticks at round figures about `count` apart. */
export function axis(values: number[], count = 5): { low: number; high: number; ticks: number[]; digits: number } {
  // Without a least span, a lead of a hundredth of a point would fill the chart.
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)]
  const span = Math.max(high - low, 0.5)
  const rough = span / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].find((size) => size * power >= rough * 0.999)! * power
  const [from, to] = [Math.floor(low / step + 1e-9), Math.ceil(high / step - 1e-9)]
  // Never a flat axis, even when every figure is zero.
  const last = Math.max(to, from + 1)
  const ticks = Array.from({ length: last - from + 1 }, (_, i) => Number(((from + i) * step).toFixed(6)) || 0)
  const digits = Math.max(...ticks.map((tick) => `${tick}`.split('.')[1]?.length ?? 0))
  return { low: ticks[0], high: ticks.at(-1)!, ticks, digits }
}

/** Up to `most` places out of `length`, evenly spread and always with the first and the last. */
export function spread(length: number, most: number): number[] {
  const count = Math.min(length, Math.max(2, most))
  if (count < 2) return length ? [0] : []
  return [...new Set(Array.from({ length: count }, (_, i) => Math.round((i * (length - 1)) / (count - 1))))]
}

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
