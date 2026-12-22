import type { ReactNode } from 'react'
import { changeValue, clock, conviction, moveRange, percentMove, probability } from '../lib/format.ts'
import {
  enactedLabel,
  fieldLabel,
  groundLabel,
  humanize,
  listLabel,
  lowerFirst,
  metricLabel,
  readableNote,
  roundLabel,
  standardLabel,
  statusLabel,
} from '../lib/labels.ts'
import { billKey } from '../lib/logic.ts'
import { expectedMove, moves } from '../lib/move.ts'
import { fields, list, number, statusHistory, text, texts, webUrl } from '../lib/parse.ts'
import type { Bill, Member } from '../lib/types.ts'
import { Direction } from './Direction.tsx'
import { VoteMark } from './VoteMark.tsx'

interface Props {
  bill: Bill
  bills: Bill[]
  members: Member[]
  dryRun: boolean
  onSelectBill: (bill: Bill) => void
  onOpenMember: (memberId: string) => void
}

export function BillDetail({ bill, bills, members, dryRun, onSelectBill, onOpenMember }: Props) {
  const data = fields(bill.data)
  const rival = bills.find((other) => other.id === data.competing_with)
  const backers = [bill.sponsor, ...texts(data.cosponsors)].filter((id): id is string => Boolean(id))
  const counterEvidence = list(data.counter_evidence).map(fields)
  const history = statusHistory(data)

  return (
    <article className="detail" aria-labelledby="detail-title" id="bill">
      <header>
        <h2 id="detail-title">
          <span className="ticker">{bill.ticker}</span> {bill.name}
        </h2>
        <p>
          <Direction value={bill.direction} />. {listLabel(bill.list)}. Bill {billKey(bill)}.{' '}
          {dryRun && <span className="test-tag">Test data</span>}
        </p>
        <p>
          <strong>{statusLabel(bill.status)}</strong>
          {text(data.enacted_by) && <>. {enactedLabel(text(data.enacted_by))}</>}.
        </p>
        <dl className="facts">
          {backers.length > 0 && (
            <div>
              <dt>{backers.length > 1 ? 'Sponsors' : 'Sponsor'}</dt>
              {backers.map((id) => (
                <dd key={id}>
                  <MemberLink id={id} members={members} onOpen={onOpenMember} />
                </dd>
              ))}
            </div>
          )}
          {rival && (
            <div>
              <dt>Competed with</dt>
              <dd>
                <button type="button" className="text-button" onClick={() => onSelectBill(rival)}>
                  {rival.ticker}, {rival.direction?.toLowerCase()} (bill {billKey(rival)})
                </button>
              </dd>
            </div>
          )}
        </dl>
      </header>

      <ExpectedMove bill={bill} />

      <Section title="Thesis">
        <Prose value={data.mechanism} />
        {text(data.net_call) && <p>{text(data.net_call)}</p>}
      </Section>

      <Section title="Risks">
        <Lines values={texts(data.risk_disclosures)} empty="No risks were recorded." />
        {counterEvidence.length > 0 && (
          <>
            <h4>Evidence against it</h4>
            <Lines
              values={counterEvidence.map((item) => [text(item.note), text(item.id)].filter(Boolean).join(' '))}
            />
          </>
        )}
      </Section>

      <Section title="What would prove it wrong">
        <Lines values={texts(data.invalidation)} empty="Nothing was recorded." />
      </Section>

      <Section title="Evidence">
        <Evidence items={list(data.evidence).map(fields)} />
      </Section>

      <Section title="Amendments">
        <Amendments bill={bill} members={members} />
      </Section>

      <Section title="The President">
        <President value={fields(data.president)} />
      </Section>

      <Section title="The Chief Justice">
        <ChiefJustice value={fields(data.judge)} />
      </Section>

      <MustPass value={fields(data.must_pass)} />

      <Section title="Status timeline">
        {history.length === 0 && <p className="quiet">No history was recorded.</p>}
        <ol className="timeline">
          {history.map((entry, i) => (
            <li key={i}>
              <time dateTime={entry.time}>{clock(entry.time)}</time>
              <span>
                <strong>{statusLabel(entry.status)}</strong>
                {entry.note && <small>{readableNote(entry.note)}</small>}
              </span>
            </li>
          ))}
        </ol>
        {history.length > 0 && <p className="quiet">Toronto time.</p>}
      </Section>
    </article>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

function Prose({ value }: { value: unknown }) {
  return text(value) ? <p>{text(value)}</p> : <p className="quiet">Nothing was recorded.</p>
}

function Lines({ values, empty }: { values: string[]; empty?: string }) {
  const lines = values.filter(Boolean)
  if (lines.length === 0) return empty ? <p className="quiet">{empty}</p> : null
  return (
    <ul className="lines">
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  )
}

function MemberLink({ id, members, onOpen }: { id: string; members: Member[]; onOpen: (id: string) => void }) {
  const member = members.find((candidate) => candidate.id === id)
  if (!member) return <>{humanize(id)}</>
  return (
    <button type="button" className="text-button" onClick={() => onOpen(id)}>
      {member.title}
    </button>
  )
}

function ExpectedMove({ bill }: { bill: Bill }) {
  const { congress, judge } = moves(bill.data)
  const published = expectedMove(bill.data)
  const metric = text(fields(fields(bill.data).claim).metric)
  return (
    <section className="expected">
      <h3>Expected move</h3>
      <p className="big-move">
        {percentMove(published.move)} {metric && <small>{metricLabel(metric)}</small>}
      </p>
      <dl className="figures">
        <div>
          <dt>Range</dt>
          <dd>{moveRange(published.range)}</dd>
        </div>
        <div>
          <dt>Probability</dt>
          <dd>{probability(bill.probability ?? published.probability)}</dd>
        </div>
        <div>
          <dt>Conviction</dt>
          <dd>{conviction(bill.conviction)}</dd>
        </div>
      </dl>
      {judge && (
        <p className="quiet">
          These are the Chief Justice's figures. Congress said {percentMove(congress.move)}, range{' '}
          {moveRange(congress.range)}, probability {probability(congress.probability)}.
        </p>
      )}
    </section>
  )
}

function Evidence({ items }: { items: Record<string, unknown>[] }) {
  if (items.length === 0) return <p className="quiet">No evidence was recorded.</p>
  return (
    <ul className="evidence">
      {items.map((item, i) => {
        const url = webUrl(item.url)
        const source = text(item.source) || 'Source'
        return (
          <li key={i}>
            {text(item.claim) || 'No description.'}
            <small>
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer nofollow">
                  {source}
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              ) : (
                source
              )}{' '}
              {[text(item.as_of).slice(0, 10), text(item.id)].filter(Boolean).join(', ')}
            </small>
          </li>
        )
      })}
    </ul>
  )
}

/** The changes themselves. Amendment ballots aren't stored, so no count is shown. */
function Amendments({ bill, members }: { bill: Bill; members: Member[] }) {
  const versions = list(fields(bill.data).history)
    .map(fields)
    .map((version) => ({ ...version, changes: list(version.changes).map(fields) }) as Record<string, unknown> & {
      changes: Record<string, unknown>[]
    })
    .filter((version) => version.changes.length > 0)
  if (versions.length === 0) return <p className="quiet">The bill was not amended.</p>

  return versions.map((version, i) => {
    const author = members.find((member) => member.id === version.by)
    return (
      <div className="amendment" key={i}>
        <h4>
          {version.stage === 'SENATE_AMENDMENTS' ? 'Senate amendments' : roundLabel(text(version.stage))}
          {number(version.version) != null && <small>Version {number(version.version)}</small>}
        </h4>
        {author && <p className="quiet">Drafted by the {author.title}.</p>}
        <dl>
          {version.changes.map((change, j) => {
            const field = text(change.field)
            const before = changeValue(field, change.before)
            const after = changeValue(field, change.after)
            return (
              <div key={j}>
                <dt>{fieldLabel(field)}</dt>
                <dd>
                  {before.length > 0 && (
                    <del>
                      <span className="visually-hidden">Before: </span>
                      {before.join('; ')}
                    </del>
                  )}
                  <ins>
                    <span className="change-word">{before.length > 0 ? 'Now: ' : 'Added: '}</span>
                    {after.join('; ') || 'Nothing'}
                  </ins>
                </dd>
              </div>
            )
          })}
        </dl>
        {text(version.rationale) && <p>{text(version.rationale)}</p>}
      </div>
    )
  })
}

function President({ value }: { value: Record<string, unknown> }) {
  const decisions = Object.entries(value).map(([round, decision]) => ({ round, ...fields(decision) }) as Record<string, unknown>)
  if (decisions.length === 0) return <p className="quiet">The bill never reached the President.</p>
  return decisions.map((decision, i) => {
    const grounds = texts(decision.grounds).map(groundLabel)
    return (
      <div className="decision" key={i}>
        <p>
          <VoteMark vote={text(decision.action) || 'NONE'} />
          {decisions.length > 1 && <small>{roundLabel(text(decision.round))}</small>}
        </p>
        {text(decision.statement) && <blockquote>{text(decision.statement)}</blockquote>}
        {grounds.length > 0 && <p>Grounds: {grounds.join(', ')}.</p>}
        {text(decision.cure) && <p>What would cure it: {text(decision.cure)}</p>}
      </div>
    )
  })
}

function ChiefJustice({ value }: { value: Record<string, unknown> }) {
  if (!text(value.ruling)) return <p className="quiet">The bill never reached the Chief Justice.</p>
  const answers = changeValue('', value.answers_to_veto)
  const standards = Object.entries(fields(value.standards))
  return (
    <div className="decision">
      <p>
        <VoteMark vote={text(value.ruling)} />
      </p>
      {text(value.issue_summary) && <p>Issue: {text(value.issue_summary)}</p>}
      {text(value.opinion) && <blockquote>{text(value.opinion)}</blockquote>}
      {answers.length > 0 && (
        <>
          <h4>Answer to the veto</h4>
          <Lines values={answers} />
        </>
      )}
      {standards.length > 0 && (
        <p>
          Standards:{' '}
          {standards.map(([code, result]) => `${standardLabel(code)}: ${text(result) || 'not given'}`).join(', ')}.
        </p>
      )}
      {text(value.validity_notes) && <p>{text(value.validity_notes)}</p>}
    </div>
  )
}

function MustPass({ value }: { value: Record<string, unknown> }) {
  const share = number(value.share)
  const before = text(value.prior_status)
  if (share == null && !before) return null
  return (
    <Section title="Must-pass vote">
      <p>
        {share != null && `Won ${probability(share)} of the available ranking points. `}
        {before && `Status before the vote: ${lowerFirst(statusLabel(before))}.`}
      </p>
    </Section>
  )
}
