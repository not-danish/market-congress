import { useLayoutEffect, useRef } from 'react'

/** Tells a marker, such as the line under the open tab, where the chosen one of its siblings is: --x, --y, --w and --h. */
export function useSlider(chosen: string) {
  const marker = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const own = marker.current
    const box = own?.parentElement
    if (!own || !box) return
    const follow = () => {
      const target = box.querySelector<HTMLElement>(chosen)
      own.hidden = !target
      if (!target) return
      // The first time, appear in place instead of sliding in from the corner.
      const first = !own.style.getPropertyValue('--w')
      if (first) own.style.transition = 'none'
      const place = { x: target.offsetLeft, y: target.offsetTop, w: target.offsetWidth, h: target.offsetHeight }
      for (const [name, value] of Object.entries(place)) own.style.setProperty(`--${name}`, `${value}px`)
      if (first) {
        void own.offsetWidth
        own.style.transition = ''
      }
      // On phones a long list is a sideways strip. This keeps the choice in view without moving the page.
      const past = target.offsetLeft + target.offsetWidth + 16 - box.clientWidth
      if (box.scrollLeft < past || box.scrollLeft > target.offsetLeft - 16) box.scrollLeft = Math.max(0, past)
    }
    follow()
    const watcher = new ResizeObserver(follow)
    watcher.observe(box)
    for (const child of box.children) if (child !== own) watcher.observe(child)
    return () => watcher.disconnect()
  })
  return marker
}
