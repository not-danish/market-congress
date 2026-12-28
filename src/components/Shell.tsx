import type { CSSProperties, ReactNode } from 'react'
import { PORTFOLIO, PREDICTIONS } from '../lib/route.ts'
import type { LiveStatus, SessionSummary } from '../lib/types.ts'
import { LiveBanner } from './LiveBanner.tsx'
import { Logo } from './Logo.tsx'
import { Notice } from './Notice.tsx'

const PAGES = [
  ['predictions', 'Predictions', PREDICTIONS],
  ['portfolio', 'Portfolio', PORTFOLIO],
] as const

interface Props {
  page: (typeof PAGES)[number][0]
  live: LiveStatus | undefined
  failed: boolean
  sessions: SessionSummary[]
  /** The session on screen, which the live notice has no need to offer. */
  viewing?: string
  onOpen: (sessionId: string) => void
  children: ReactNode
}

/** The header and footer that both pages share. */
export function Shell({ page, live, failed, sessions, viewing, onOpen, children }: Props) {
  return (
    // The pattern for "wants a change" is drawn in Chamber. Set here, the reference is to this page, not to the CSS file.
    <div className="site" style={{ '--stripe': 'url(#stripe)' } as CSSProperties}>
      <header className="wrap bar">
        <span className="brand">
          <Logo />
          Market Congress
        </span>
        <nav className="menu" aria-label="Pages">
          {PAGES.map(([id, name, href]) => (
            <a key={id} href={href} aria-current={id === page ? 'page' : undefined}>
              {name}
            </a>
          ))}
        </nav>
        <Notice />
        <LiveBanner live={live} failed={failed} sessions={sessions} viewing={viewing} onOpen={onOpen} />
      </header>
      {children}
      <footer className="wrap">
        <p className="foot">
          <span>
            An AI legislature that predicts stock moves: 11 representatives, 5 senators, a President and a Chief Justice.
          </span>
          <a href="https://sdanish.com">Built by Danish Siddiqui</a>
        </p>
      </footer>
    </div>
  )
}

/** While something loads, or when there is nothing to show. */
export function Message({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <div className="message" role="status" aria-busy={busy}>
      {children}
    </div>
  )
}
