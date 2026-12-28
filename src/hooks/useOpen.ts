import { useCallback, useState } from 'react'

/** Which rows of a list are open. */
export function useOpen() {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const set = useCallback(
    (id: string, on?: boolean) =>
      setOpen((old) => {
        const next = new Set(old)
        if (on ?? !old.has(id)) next.add(id)
        else next.delete(id)
        return next
      }),
    [],
  )
  return { open, set }
}
