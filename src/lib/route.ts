import type { SessionSummary } from './types.ts'

export const PREDICTIONS = '/market-congress/'
export const PORTFOLIO = '/market-congress/portfolio/'

/** With or without the last slash: some servers answer both. */
export const isPortfolio = (path: string) => `${path}/`.startsWith(PORTFOLIO)

export const sessionHref = (session: string, bill?: string) =>
  `${PREDICTIONS}?${new URLSearchParams({ session, ...(bill && { bill }) })}`

/** Where "2026-12-27-POST-B06" can be read, or null if its session isn't public. */
export function billLink(billId: string | null, sessions: Pick<SessionSummary, 'id'>[]) {
  const [, session, bill] = /^(.+)-(B\d+\w*)$/.exec(billId ?? '') ?? []
  return session && sessions.some(({ id }) => id === session) ? { href: sessionHref(session, bill), session, bill } : null
}
