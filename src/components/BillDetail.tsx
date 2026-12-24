import { useCallback, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useSlider } from '../hooks/useSlider.ts'
import { emojiOf, nameOf } from '../lib/cast.ts'
import { changed, changeValue, clock, conviction, moveRange, percentMove, probability } from '../lib/format.ts'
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
import { sentences } from '../lib/prose.ts'
import type { Bill, Member } from '../lib/types.ts'
import { Highlight, Points, SourceContext, SourceLinks } from './Points.tsx'

interface Props {
  bill: Bill
  bills: Bill[]
  members: Member[]
  onSelectBill: (bill: Bill) => void
  onOpenMember: (memberId: string) => void
}

type PanelProps = Props & { wanted?: string }

const evidenceOf = (bill: Bill) => list(fields(bill.data).evidence).map(fields)

const TABS = ['Case', 'Evidence', 'Record'] as const

/** The reasoning, the evidence and the paper trail behind a bill, one tab at a time. */
export function BillDetail(props: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Case')
  /** The evidence a numbered source link asked for. */
  const [wanted, setWanted] = useState<string>()
  const sources = useMemo(
    () => ({
      items: evidenceOf(props.bill).map((item) => ({ code: text(item.id), name: text(item.source) || 'Source' })),
      open: (code: string) => {
        setWanted(code)
        setTab('Evidence')
      },
    }),
    [props.bill],
  )
  const show = (name: (typeof TABS)[number]) => {
    setWanted(undefined)
    setTab(name)
  }
  const marker = useSlider('[aria-selected="true"]')
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
    show(next)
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
            onClick={() => show(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`} key={`${props.bill.id} ${tab}`}>
        <SourceContext value={sources}>
          <Panel {...props} wanted={wanted} />
        </SourceContext>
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
  const netCall = sentences(text(data.net_call))
  const against = list(data.counter_evidence).map(fields)
  const { congress, judge } = moves(data)
  const expected = expectedMove(data)
  const metric = text(fields(data.claim).metric)
  const enacted = text(data.enacted_by)
  return (
    <>
      <div className="column">
        <Part title="Thesis">
          <Points items={sentences(text(data.mechanism))} first={4} />
        </Part>
        {netCall.length > 0 && (
          <Part title="On balance">
            <Points items={netCall} />
          </Part>
        )}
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
          <Points items={texts(data.risk_disclosures)} />
        </Part>
        {against.length > 0 && (
          <Part title="Evidence against it">
            <Points items={against.map((item) => text(item.note))} codes={against.map((item) => text(item.id))} />
          </Part>
        )}
        <Part title="What would prove it wrong">
          <Points items={texts(data.invalidation)} />
        </Part>
      </div>
    </>
  )
}

function Evidence({ bill, wanted }: PanelProps) {
  const items = evidenceOf(bill)
  const arrive = useCallback((element: HTMLElement | null) => {
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'center' })
  }, [])
  if (items.length === 0) return <p>No evidence was recorded.</p>
  return items.map((item, i) => {
    const url = webUrl(item.url)
    const source = text(item.source) || 'Source'
    return (
      <div
        key={i}
        className="exhibit"
        data-number={i + 1}
        {...(wanted && text(item.id) === wanted && { ref: arrive, tabIndex: -1, 'data-wanted': true })}
      >
        <p>
          <span className="visually-hidden">Source {i + 1}: </span>
          <Highlight words={text(item.claim) || 'No description.'} />
        </p>
        <small>
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer nofollow">
              {source}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : (
            source
          )}
          {text(item.as_of) && `, ${text(item.as_of).slice(0, 10)}`}
          {text(item.id) && (
            <>
              , <span className="code">{text(item.id)}</span>
            </>
          )}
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
            ...byField(changes).map(({ field, removed, added }): [string, ReactNode] => [
              fieldLabel(field),
              removed.length + added.length > 0 && <Change before={removed} after={added} />,
            ]),
          ]}
        />
        {text(version.rationale) && <p className="quiet">{text(version.rationale)}</p>}
      </Part>
    )
  })
}

/** One entry per field: a round of amendments can touch the same field several times. */
function byField(changes: Fields[]) {
  const rows = new Map<string, { removed: string[]; added: string[] }>()
  for (const change of changes) {
    const field = text(change.field)
    const { removed, added } = changed(field, change.before, change.after)
    const row = rows.get(field) ?? { removed: [], added: [] }
    rows.set(field, { removed: [...row.removed, ...removed], added: [...row.added, ...added] })
  }
  return [...rows].map(([field, row]) => ({ field, ...row }))
}

const CODE_ONLY = /^E-[A-Z0-9]+-[A-Z]?\d+$/
const SHORT = 40

function Change({ before, after }: { before: string[]; after: string[] }) {
  const [open, setOpen] = useState(false)
  if ([...before, ...after].every((line) => CODE_ONLY.test(line)))
    return (
      <>
        {after.length > 0 && <p>Added <SourceLinks codes={after} /></p>}
        {before.length > 0 && <p>Removed <SourceLinks codes={before} /></p>}
      </>
    )
  if ([...before, ...after].some((line) => line.length > SHORT))
    return (
      <>
        {after.length > 0 && <p className="quiet label">{before.length > 0 ? 'Now says' : 'Added'}</p>}
        {after.length > 0 && <Points items={after} first={3} />}
        {before.length > 0 && (
          <button type="button" className="text-button fold" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide' : 'Show'} the earlier wording
          </button>
        )}
        {open && (
          <ul className="points earlier">
            {before.map((line, i) => (
              <li key={i}>
                <del>{line}</del>
              </li>
            ))}
          </ul>
        )}
      </>
    )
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
  <>
    <p>
      <b>{action}</b>
    </p>
    {words && <Points items={sentences(words)} first={3} />}
  </>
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
      {text(value.validity_notes) && (
        <>
          <p>Notes:</p>
          <Points items={sentences(text(value.validity_notes))} first={3} />
        </>
      )}
    </div>
  )
}
