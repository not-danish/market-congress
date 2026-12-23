import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { useSlider } from '../hooks/useSlider.ts'
import { emojiOf, nameOf } from '../lib/cast.ts'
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
  voteLabel,
} from '../lib/labels.ts'
import { billKey } from '../lib/logic.ts'
import { expectedMove, moves } from '../lib/move.ts'
import { fields, list, number, statusHistory, text, texts, webUrl, type Fields } from '../lib/parse.ts'
import type { Bill, Member } from '../lib/types.ts'

interface Props {
  bill: Bill
  bills: Bill[]
  members: Member[]
  onSelectBill: (bill: Bill) => void
  onOpenMember: (memberId: string) => void
}

const TABS = ['Case', 'Evidence', 'Record'] as const

/** The reasoning, the evidence and the paper trail behind a bill, one tab at a time. */
export function BillDetail(props: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Case')
  const marker = useSlider('[aria-selected="true"]')
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
    setTab(next)
    event.currentTarget.querySelector<HTMLElement>(`#tab-${next}`)?.focus()
  }
  const Panel = { Case, Evidence, Record }[tab]
  return (
    <section className="why" aria-label={`Why: ${props.bill.ticker}`}>
      <div className="tabs" role="tablist" onKeyDown={onKeyDown}>
        <span className="underline" ref={marker} />
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-selected={name === tab}
            aria-controls="panel"
            tabIndex={name === tab ? 0 : -1}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`} key={`${props.bill.id} ${tab}`}>
        <Panel {...props} />
      </div>
    </section>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="part">
      <h2>{title}</h2>
      {children}
    </div>
  )
}

function Lines({ values, empty }: { values: string[]; empty: string }) {
  const lines = values.filter(Boolean)
  if (lines.length === 0) return <p>{empty}</p>
  return (
    <ul>
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  )
}

/** Name and value rows. Rows without a value are left out. */
function Rows({ rows }: { rows: [name: string, value: ReactNode][] }) {
  return (
    <dl className="rows">
      {rows.map(
        ([name, value]) =>
          value && (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ),
      )}
    </dl>
  )
}

function Case({ bill }: Props) {
  const data = fields(bill.data)
  const thesis = [text(data.mechanism), text(data.net_call)].filter(Boolean).join(' ')
  const against = list(data.counter_evidence).map(fields)
  const { congress, judge } = moves(data)
  const expected = expectedMove(data)
  const metric = text(fields(data.claim).metric)
  const enacted = text(data.enacted_by)
  return (
    <>
      <div className="column">
        <Part title="Thesis">
          {/* Keeps an evidence code such as E-US-007 on one line. */}
          <p className="big">
            {thesis ? thesis.split(/\b(E-[A-Z]+-\d+)/).map((piece, i) => (i % 2 ? <span className="code" key={i}>{piece}</span> : piece)) : 'Nothing was recorded.'}
          </p>
        </Part>
        <Part title="Prediction">
          <Rows
            rows={[
              ['Company', bill.name],
              ['Status', [statusLabel(bill.status), enacted && lowerFirst(enactedLabel(enacted))].filter(Boolean).join(', ')],
              ['List', listLabel(bill.list)],
              ['Move', `${percentMove(expected.move)}${metric && `, ${metricLabel(metric)}`}`],
              ['Range', moveRange(expected.range)],
              ['Probability', probability(bill.probability ?? expected.probability)],
              ['Conviction', conviction(bill.conviction)],
            ]}
          />
          {judge && (
            <p className="quiet">
              These are the Chief Justice’s figures. Congress said {percentMove(congress.move)}, range{' '}
              {moveRange(congress.range)}, probability {probability(congress.probability)}.
            </p>
          )}
        </Part>
      </div>
      <div className="column">
        <Part title="Risks">
          <Lines values={texts(data.risk_disclosures)} empty="Nothing was recorded." />
        </Part>
        {against.length > 0 && (
          <Part title="Evidence against it">
            <Lines values={against.map((item) => [text(item.note), text(item.id)].filter(Boolean).join(' '))} empty="" />
          </Part>
        )}
        <Part title="What would prove it wrong">
          <Lines values={texts(data.invalidation)} empty="Nothing was recorded." />
        </Part>
      </div>
    </>
  )
}

function Evidence({ bill }: Props) {
  const items = list(fields(bill.data).evidence).map(fields)
  if (items.length === 0) return <p>No evidence was recorded.</p>
  return items.map((item, i) => {
    const url = webUrl(item.url)
    const source = text(item.source) || 'Source'
    return (
      <div key={i}>
        <p>{text(item.claim) || 'No description.'}</p>
        <small>
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer nofollow">
              {source}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : (
            source
          )}
          {[text(item.as_of).slice(0, 10), text(item.id)].filter(Boolean).map((detail) => `, ${detail}`)}
        </small>
      </div>
    )
  })
}

function Record({ bill, bills, members, onSelectBill, onOpenMember }: Props) {
  const data = fields(bill.data)
  const history = statusHistory(data)
  const rival = bills.find((other) => other.id === data.competing_with)
  const sponsors = [bill.sponsor, ...texts(data.cosponsors)].filter((id): id is string => Boolean(id))
  const mustPass = fields(data.must_pass)
  const share = number(mustPass.share)
  const before = text(mustPass.prior_status)
  return (
    <>
      <div className="column">
        <Part title="Timeline, Toronto time">
          <ol>
            {sponsors.length > 0 && (
              <li>
                Sponsored by{' '}
                {sponsors.map((id, i) => {
                  const member = members.find((candidate) => candidate.id === id)
                  return (
                    <span key={id}>
                      {i > 0 && ', '}
                      {member ? (
                        <button type="button" className="text-button" onClick={() => onOpenMember(id)}>
                          <span aria-hidden="true">{emojiOf(member)} </span>
                          {nameOf(member)}
                        </button>
                      ) : (
                        humanize(id)
                      )}
                    </span>
                  )
                })}
              </li>
            )}
            {rival && (
              <li>
                Competed with{' '}
                <button type="button" className="text-button" onClick={() => onSelectBill(rival)}>
                  {rival.ticker} {rival.direction?.toLowerCase()} (bill {billKey(rival)})
                </button>
              </li>
            )}
            {history.map((entry, i) => (
              <li key={i}>
                {statusLabel(entry.status)}{' '}
                <small>
                  <time dateTime={entry.time}>{clock(entry.time)}</time>
                  {entry.note && `, ${readableNote(entry.note)}`}
                </small>
              </li>
            ))}
          </ol>
        </Part>
      </div>
      <div className="column">
        <Amendments bill={bill} members={members} />
        <Part title="The President">
          <President value={fields(data.president)} />
        </Part>
        <Part title="The Chief Justice">
          <ChiefJustice value={fields(data.judge)} />
        </Part>
        {(share != null || before) && (
          <Part title="Must-pass vote">
            <p>
              {share != null && `Won ${probability(share)} of the available ranking points. `}
              {before && `Status before the vote: ${lowerFirst(statusLabel(before))}.`}
            </p>
          </Part>
        )}
      </div>
    </>
  )
}

/** The changes themselves. Amendment ballots aren't stored, so no count is shown. */
function Amendments({ bill, members }: { bill: Bill; members: Member[] }) {
  const versions = list(fields(bill.data).history)
    .map(fields)
    .map((version) => ({ version, changes: list(version.changes).map(fields) }))
    .filter(({ changes }) => changes.length > 0)
  if (versions.length === 0) {
    return (
      <Part title="Amendments">
        <p>The bill was not amended.</p>
      </Part>
    )
  }
  return versions.map(({ version, changes }, i) => {
    const author = members.find((member) => member.id === version.by)
    const stage = version.stage === 'SENATE_AMENDMENTS' ? 'Senate amendments' : roundLabel(text(version.stage))
    return (
      <Part key={i} title={number(version.version) == null ? stage : `${stage}, version ${number(version.version)}`}>
        <Rows
          rows={[
            ['Drafted by', author && nameOf(author)],
            ...changes.map((change): [string, ReactNode] => {
              const field = text(change.field)
              return [fieldLabel(field), <Change before={changeValue(field, change.before)} after={changeValue(field, change.after)} />]
            }),
          ]}
        />
        {text(version.rationale) && <p className="quiet">{text(version.rationale)}</p>}
      </Part>
    )
  })
}

function Change({ before, after }: { before: string[]; after: string[] }) {
  return (
    <>
      {before.length > 0 && (
        <del>
          <span className="visually-hidden">Before: </span>
          {before.join('; ')}
        </del>
      )}{' '}
      <ins>
        <span className={before.length > 0 ? 'visually-hidden' : undefined}>{before.length > 0 ? 'Now: ' : 'Added: '}</span>
        {after.join('; ') || 'Nothing'}
      </ins>
    </>
  )
}

const Said = ({ action, words }: { action: string; words: string }) => (
  <p>
    <b>{action}.</b> {words}
  </p>
)

function President({ value }: { value: Fields }) {
  const decisions = Object.entries(value).map(([round, decision]) => ({ round, decision: fields(decision) }))
  if (decisions.length === 0) return <p>The bill never reached the President.</p>
  return decisions.map(({ round, decision }) => {
    const grounds = texts(decision.grounds).map(groundLabel)
    return (
      <div className="decision" key={round}>
        <Said action={voteLabel(text(decision.action) || 'NONE')} words={text(decision.statement)} />
        {grounds.length > 0 && <p>Grounds: {grounds.map(lowerFirst).join(', ')}.</p>}
        {text(decision.cure) && <p>What would cure it: {text(decision.cure)}</p>}
      </div>
    )
  })
}

function ChiefJustice({ value }: { value: Fields }) {
  if (!text(value.ruling)) return <p>The bill never reached the Chief Justice.</p>
  const answers = changeValue('', value.answers_to_veto)
  const standards = Object.entries(fields(value.standards))
  return (
    <div className="decision">
      <Said action={voteLabel(text(value.ruling))} words={text(value.opinion)} />
      {text(value.issue_summary) && <p>Issue: {text(value.issue_summary)}</p>}
      {answers.length > 0 && <p>Answer to the veto: {answers.join(' ')}</p>}
      {standards.length > 0 && (
        <p>
          Standards: {standards.map(([code, result]) => `${lowerFirst(standardLabel(code))} ${text(result) || 'not given'}`).join(', ')}.
        </p>
      )}
      {text(value.validity_notes) && <p>{text(value.validity_notes)}</p>}
    </div>
  )
}
