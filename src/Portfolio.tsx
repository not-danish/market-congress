import { useCallback, useMemo, type ReactNode } from 'react'
import { HowItWorks } from './components/Fold.tsx'
import { Activity, Holdings, Pending } from './components/portfolio/Lists.tsx'
import { Soon, Worth } from './components/portfolio/Worth.tsx'
import { Message, Shell } from './components/Shell.tsx'
import { useLiveStatus } from './hooks/useLiveStatus.ts'
import { useLoad } from './hooks/useLoad.ts'
import { loadMembers, loadSessions } from './lib/data.ts'
import { roundMoney } from './lib/format.ts'
import { listSessions, MEMBERS } from './lib/logic.ts'
import { fields, text } from './lib/parse.ts'
import { readSummary, ruleLines } from './lib/portfolio.ts'
import { loadPortfolio, type PortfolioRecord } from './lib/portfolioData.ts'
import { sessionHref } from './lib/route.ts'
import type { Member, SessionSummary } from './lib/types.ts'
import './portfolio.css'

/** On the dev server only, ?fixture=behind and so on show made-up portfolios. The built site has none of this. */
const made = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('fixture') : null
const load = import.meta.env.DEV && made !== null
  ? () => import('./lib/portfolioFixture.ts').then(({ fixture }) => fixture(made))
  : loadPortfolio

const openSession = (id: string) => window.location.assign(sessionHref(id))

export default function Portfolio() {
  const members = useLoad('members', loadMembers)
  // Only the links need the sessions, so the page doesn't wait for them.
  const sessionList = useLoad('sessions', loadSessions)
  const record = useLoad('portfolio', load)
  const { reload } = record
  const { reload: reloadSessions } = sessionList
  // A change in the live status can mean the evening's results are in.
  const live = useLiveStatus(
    useCallback(() => {
      reload()
      reloadSessions()
    }, [reload, reloadSessions]),
  )
  const sessions = useMemo(() => listSessions(sessionList.data ?? []), [sessionList.data])
  const retry = () => {
    record.reload()
    for (const source of [members, sessionList]) if (source.failed) source.reload()
  }

  let problem: ReactNode
  if (members.failed || record.failed) {
    problem = (
      <Message>
        The portfolio could not be loaded. Check your connection and try again.
        <button type="button" onClick={retry}>
          Try again
        </button>
      </Message>
    )
  } else if (!members.data || record.data === undefined) {
    problem = <Message busy>Loading the portfolio…</Message>
  } else if (!record.data) {
    problem = (
      <Message>
        The portfolio isn’t in the public record right now.
        <button type="button" onClick={retry}>
          Try again
        </button>
      </Message>
    )
  }

  return (
    <Shell page="portfolio" {...live} sessions={sessions} onOpen={openSession}>
      <main className="portfolio">
        {import.meta.env.DEV && made !== null && <p className="tag">Made-up data</p>}
        <h1>Paper portfolio, run by an AI legislature</h1>
        {problem ?? <Page record={record.data!} members={members.data!} sessions={sessions} />}
      </main>
    </Shell>
  )
}

function Page({ record, members, sessions }: { record: PortfolioRecord; members: Member[]; sessions: SessionSummary[] }) {
  const { portfolio, days } = record
  const summary = readSummary(portfolio)
  const data = fields(portfolio.data)
  const market = text(fields(data.market).name) || 'S&P 500'
  const lists = { record, members, sessions, market }
  // Two closes make a line: the one before the first trading day, and the first.
  const started = summary.started && days.length > 1
  return (
    <>
      {started ? <Worth portfolio={portfolio} days={days} summary={summary} market={market} /> : <Soon portfolio={portfolio} />}
      {started && <Holdings {...lists} summary={summary} />}
      <Pending {...lists} />
      <Activity {...lists} />
      <HowItWorks lines={ruleLines(data.rules, market, roundMoney(portfolio.starting_cash, portfolio.currency))}>
        <p className="real">
          This isn’t the real Congress, and the money is pretend. AI plays all {MEMBERS} members, who debate what to buy and sell and vote on it.
        </p>
      </HowItWorks>
    </>
  )
}
