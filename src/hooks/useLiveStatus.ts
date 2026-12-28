import { useEffect, useRef } from 'react'
import { loadLiveStatus, watchLiveStatus } from '../lib/data.ts'
import { useLoad } from './useLoad.ts'

/**
 * The live_status row, by Realtime, with a poll every minute in case that drops. Calls onChange
 * when the row has changed since it was first read, so that a page can load what is new.
 */
export function useLiveStatus(onChange: () => void) {
  const { data: live, failed, reload } = useLoad('live', loadLiveStatus)
  useEffect(() => {
    const stopWatching = watchLiveStatus(reload)
    const timer = setInterval(reload, 60_000)
    return () => {
      stopWatching()
      clearInterval(timer)
    }
  }, [reload])

  const seen = useRef<string>(undefined)
  useEffect(() => {
    if (seen.current && live && seen.current !== live.updated_at) onChange()
    seen.current = live?.updated_at
  }, [live, onChange])
  return { live, failed }
}
