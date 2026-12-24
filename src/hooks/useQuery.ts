import { useCallback, useSyncExternalStore } from 'react'

const CHANGED = 'querychange'

const subscribe = (onChange: () => void) => {
  window.addEventListener('popstate', onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

export interface Selection {
  session?: string
  bill?: string
  round?: string
}

/** The selected session, bill and round, kept in the URL so that any view can be shared. */
export function useQuery() {
  const search = useSyncExternalStore(subscribe, () => window.location.search)
  const params = new URLSearchParams(search)

  const select = useCallback((selection: Selection, history: 'push' | 'replace') => {
    const next = new URLSearchParams(window.location.search)
    for (const key of ['session', 'bill', 'round'] as const) {
      const value = selection[key]
      if (value) next.set(key, value)
      else next.delete(key)
    }
    const url = `${window.location.pathname}?${next}${window.location.hash}`
    if (`?${next}` === window.location.search) return
    if (history === 'push') window.history.pushState(null, '', url)
    // Google Analytics wraps window.history and counts every change as a page view. Going to the
    // prototype skips that, so stepping through rounds isn't counted but opening a bill is.
    else History.prototype.replaceState.call(window.history, null, '', url)
    window.dispatchEvent(new Event(CHANGED))
  }, [])

  return {
    session: params.get('session'),
    bill: params.get('bill'),
    round: params.get('round'),
    select,
  }
}
