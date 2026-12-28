import { useCallback, useMemo, type ReactNode } from 'react'
import { Chart } from './components/portfolio/Chart.tsx'
import { Holdings } from './components/portfolio/Holdings.tsx'
import { Orders } from './components/portfolio/Orders.tsx'
import { Section } from './components/portfolio/parts.tsx'
import { Score, Soon } from './components/portfolio/Score.tsx'
import { Sold } from './components/portfolio/Sold.tsx'
import { BillsBought, Motions, Report } from './components/portfolio/Votes.tsx'
import { Message, Shell } from './components/Shell.tsx'
import { useLiveStatus } from './hooks/useLiveStatus.ts'
import { useLoad } from './hooks/useLoad.ts'
import { useOpen } from './hooks/useOpen.ts'
import { loadMembers, loadSessions } from './lib/data.ts'
import { roundMoney } from './lib/format.ts'
import { CHAMBERS } from './lib/logic.ts'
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

const { House, Senate } = CHAMBERS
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
  const sessions = useMemo(() => sessionList.data ?? [], [sessionList.data])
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
      {members.data && record.data && !problem ? (
        <Page record={record.data} members={members.data} sessions={sessions} />
      ) : (
        <main className="wrap cols">
          <div className="side">
            <div className="head">
              <h1>Portfolio</h1>
            </div>
          </div>
          <div className="view">{problem}</div>
        </main>
      )}
    </Shell>
  )
}

function Page({ record, members, sessions }: { record: PortfolioRecord; members: Member[]; sessions: SessionSummary[] }) {
  const { portfolio, days, holdings, orders, sold, motions } = record
  const summary = readSummary(portfolio)
  const data = fields(portfolio.data)
  const market = text(fields(data.market).name) || 'S&P 500'
  const { open, set } = useOpen()
  const tag = import.meta.env.DEV && made !== null && <span className="tag">Made-up data</span>

  const showMotion = (id: string) => {
    set(id, true)
    requestAnimationFrame(() => {
      const row = document.getElementById(id)
      row?.querySelector('button')?.focus({ preventScroll: true })
      row?.scrollIntoView({ block: 'start' })
    })
  }
  const next = (
    <Orders orders={orders} sessions={sessions} onOpenMotion={showMotion} hasMotion={(id) => motions.some((motion) => motion.id === id)} />
  )
  const nextNote = 'Each order waits for its price. If the market never reaches it, the order lapses and nothing is traded.'

  return (
    <main className="portfolio">
      <div className="wrap cols">
        <div className="side">
          {summary.started ? (
            <Score portfolio={portfolio} summary={summary} market={market} tag={tag} />
          ) : (
            <Soon portfolio={portfolio} market={market} waiting={orders.filter(({ status }) => status === 'WAITING').length} tag={tag} />
          )}
        </div>
        <div className="view">
          {summary.started ? (
            days.length > 1 ? (
              <Chart days={days} market={market} />
            ) : (
              <p className="message">The chart begins with the first close.</p>
            )
          ) : (
            <section className="first" aria-labelledby="next">
              <h2 id="next">What happens next</h2>
              <p className="quiet">{nextNote}</p>
              {next}
            </section>
          )}
        </div>
      </div>
      {summary.started && (
        <>
          <Holdings portfolio={portfolio} holdings={holdings} summary={summary} market={market} sessions={sessions} />
          <Section id="next" title="What happens next" note={<p>{nextNote}</p>}>
            {next}
          </Section>
          <Sold portfolio={portfolio} sold={sold} summary={summary} market={market} sessions={sessions} />
        </>
      )}
      <Section
        id="votes"
        title="The votes"
        note={
          <p>
            To pass, a motion needs {House.pass} of the {House.seats} votes in the House, then {Senate.pass} of the {Senate.seats} in the Senate.
          </p>
        }
      >
        <Motions motions={motions} members={members} open={open} onToggle={set} />
        <BillsBought orders={orders} sessions={sessions} />
        <Report report={fields(data.report)} />
      </Section>
      <Section id="rules" title="How it works">
        <ul className="points rules">
          {ruleLines(data.rules, market, roundMoney(portfolio.starting_cash, portfolio.currency)).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>
    </main>
  )
}
