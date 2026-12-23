import { useEffect, useState } from 'react'

export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Counts how many of these moments, in milliseconds and in order, have passed since the key last changed. */
export function useReveal(key: string, moments: number[]): number {
  const [state, setState] = useState({ key, passed: 0 })
  const schedule = moments.join()
  useEffect(() => {
    const show = (passed: number) => setState({ key, passed })
    const times = schedule.split(',').map(Number)
    if (prefersStill()) return show(times.length)
    show(0)
    const timers = times.map((ms, i) => setTimeout(() => show(i + 1), ms))
    return () => timers.forEach(clearTimeout)
  }, [key, schedule])
  return state.key === key ? state.passed : 0
}
