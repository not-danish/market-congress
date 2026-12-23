// Curved shapes for the chamber and the logo. Angles are in degrees: 0 is up, -90 is left, 90 is right.
const radians = (degrees: number) => (degrees * Math.PI) / 180
const point = (cx: number, cy: number, r: number, a: number) =>
  `${(cx + r * Math.sin(radians(a))).toFixed(2)} ${(cy - r * Math.cos(radians(a))).toFixed(2)}`

/** A curved desk between two radii and two angles, with an even gap to its neighbours and rounded corners. */
export function wedge(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, gap = 0, corner = 0) {
  const off = (r: number) => (Math.asin(gap / 2 / r) * 180) / Math.PI
  const turn = (r: number) => ((corner / r) * 180) / Math.PI
  const at = (r: number, a: number) => point(cx, cy, r, a)
  const left = (r: number) => a0 + off(r)
  const right = (r: number) => a1 - off(r)
  const [inner, outer] = [r0 + corner, r1 - corner]
  return (
    `M${at(inner, left(inner))}L${at(outer, left(outer))}Q${at(r1, left(r1))} ${at(r1, left(r1) + turn(r1))}` +
    `A${r1} ${r1} 0 0 1 ${at(r1, right(r1) - turn(r1))}Q${at(r1, right(r1))} ${at(outer, right(outer))}` +
    `L${at(inner, right(inner))}Q${at(r0, right(r0))} ${at(r0, right(r0) - turn(r0))}` +
    `A${r0} ${r0} 0 0 0 ${at(r0, left(r0) + turn(r0))}Q${at(r0, left(r0))} ${at(inner, left(inner))}Z`
  )
}

/** One seat of a ring of n, drawn upright in a box of width by height with the ring's centre below it. */
export function desk(n: number, outer: number, inner: number, gap: number) {
  const half = 90 / n
  const width = 2 * outer * Math.sin(radians(half))
  const height = outer - inner * Math.cos(radians(half))
  return { width, height, path: wedge(width / 2, outer, inner, outer, -half, half, gap, 15) }
}
