import { useCallback, useEffect, useRef, useState } from 'react'

interface Result<T> {
  key: string
  data?: T
  failed?: boolean
}

/** Loads data for a key. A null key loads nothing. A reload keeps the old data until the new data arrives. */
export function useLoad<T>(key: string | null, load: () => Promise<T>) {
  const [result, setResult] = useState<Result<T> | null>(null)
  const [attempt, setAttempt] = useState(0)
  const latest = useRef(load)
  useEffect(() => {
    latest.current = load
  })

  useEffect(() => {
    if (key === null) return
    let current = true
    latest.current().then(
      (data) => current && setResult({ key, data }),
      () => current && setResult((old) => (old?.key === key && old.data ? old : { key, failed: true })),
    )
    return () => {
      current = false
    }
  }, [key, attempt])

  const reload = useCallback(() => {
    setResult((old) => (old?.failed ? null : old))
    setAttempt((n) => n + 1)
  }, [])

  const own = result?.key === key ? result : null
  return { data: own?.data, failed: own?.failed ?? false, reload }
}
