import type { CSSProperties } from 'react'
import { wedge } from '../lib/shapes.ts'

// Five seats round a half circle, each taller than the last. The tab icon, assets/logo.svg, has three.
const SEATS = [22, 27.5, 33, 38.5, 44].map((radius, i) => wedge(0, 0, 13, radius, -90 + i * 36, -54 + i * 36, 3.2, 2))

export function Logo() {
  return (
    <svg className="mark" viewBox="-24 -43 69 44" fill="currentColor" aria-hidden="true">
      {SEATS.map((path, i) => (
        <path key={i} d={path} className={i === SEATS.length - 1 ? 'up' : undefined} style={{ '--i': i } as CSSProperties} />
      ))}
    </svg>
  )
}
