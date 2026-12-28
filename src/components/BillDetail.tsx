import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useLoad } from '../hooks/useLoad.ts'
import { useSlider } from '../hooks/useSlider.ts'
import { emojiOf, nameOf } from '../lib/cast.ts'
import { changed, changeValue, clock, conviction, money, percentMove, probability, runs } from '../lib/format.ts'
import {
  enactedLabel,
  fieldLabel,
  groundLabel,
  humanize,
  listLabel,
  lowerFirst,
  readableNote,
  roundLabel,
  standardLabel,
  statusLabel,
  voteLabel,
} from '../lib/labels.ts'
import { billKey } from '../lib/logic.ts'
import { moves, outlook, weigh } from '../lib/move.ts'
import { fields, list, number, statusHistory, text, texts, type Fields } from '../lib/parse.ts'
import { tradedWords, type Traded } from '../lib/portfolio.ts'
import { loadTraded } from '../lib/portfolioData.ts'
import { isCode, sentences, withoutCodes } from '../lib/prose.ts'
import { PORTFOLIO } from '../lib/route.ts'
import type { Bill, Member } from '../lib/types.ts'
import { Exhibit, Part, Rows, sourceOf } from './Panel.tsx'
import { Cited, Points, SourceContext, SourceLinks } from './Points.tsx'

interface Props {
  bill: Bill
  bills: Bill[]
  members: Member[]
  onSelectBill: (bill: Bill) => void
  onOpenMember: (memberId: string) => void
}

type PanelProps = Props & { wanted?: string; traded?: Traded }

const evidenceOf = (bill: Bill) => list(fields(bill.data).evidence).map(fields)

const TABS = ['Case', 'Evidence', 'Record'] as const

/** The reasoning, the evidence and the paper trail behind a bill, one tab at a time. */
export function BillDetail(props: Props) {
  const { id, published } = props.bill
  // An extra, so the page neither waits for it nor says when it fails.
  const { data: traded } = useLoad(published ? id : null, () => loadTraded(id))
  const [tab, setTab] = useState<(typeof TABS)[number]>('Case')
  /** The evidence a numbered source link asked for. */
  const [wanted, setWanted] = useState<string>()
  const sources = useMemo(
    () => ({
      items: evidenceOf(props.bill).map((item) => ({ code: text(item.id), name: sourceOf(item) })),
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
          <Panel {...props} wanted={wanted} traded={traded} />
        </SourceContext>
      </div>
    </section>
  )
}

function Case({ bill, traded }: PanelProps) {
  const data = fields(bill.data)
  const netCall = sentences(text(data.net_call))
  const against = list(data.counter_evidence).map(fields)
  const { chance, right, wrong, best, average } = outlook(bill)
  const { congress, judge } = moves(data)
  const said = weigh(bill.direction, congress)
  const enacted = text(data.enacted_by)
  const did = traded && tradedWords(traded)
  const price = (name: string, words = '') => {
    const value = number(fields(data.prices)[name])
    return value != null && `${money(value, text(data.currency) || 'USD')}${words}`
  }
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
              [bill.direction === 'DOWN' ? 'Chance it falls' : 'Chance it rises', probability(chance)],
              ['If right', percentMove(right)],
              ['If wrong', percentMove(wrong)],
              ['At best', percentMove(best)],
              ['On average', percentMove(average)],
              ['When', runs(data.claim)],
              ['Conviction', conviction(bill.conviction)],
              [fieldLabel('prices.buy_limit'), price('buy_limit', ' or less')],
              [fieldLabel('prices.target'), price('target')],
              [fieldLabel('prices.stop'), price('stop')],
              ['Portfolio', did && <a href={PORTFOLIO}>{did}</a>],
            ]}
          />
          {judge && (
            <p className="quiet">
              These are the Chief Justice’s figures. Congress gave it a {probability(said.chance)} chance: {percentMove(said.right)} if right,{' '}
              {percentMove(said.wrong)} if wrong and {percentMove(said.best)} at best.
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
  if (items.length === 0) return <p>No evidence was recorded.</p>
  return items.map((item, i) => (
    <Exhibit key={i} item={item} number={i + 1} wanted={Boolean(wanted) && text(item.id) === wanted} />
  ))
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
                  {entry.note && (
                    <>
                      , <Cited words={readableNote(entry.note)} />
                    </>
                  )}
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
  const sources = new Set(evidenceOf(bill).map((item) => text(item.id)))
  const known = (line: string) => !isCode(line) || sources.has(line)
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
            ...byField(changes, text(fields(bill.data).currency), known).map(({ field, removed, added }): [string, ReactNode] => [
              fieldLabel(field),
              <Change before={removed} after={added} />,
            ]),
          ]}
        />
        {text(version.rationale) && <p className="quiet"><Cited words={text(version.rationale)} /></p>}
      </Part>
    )
  })
}

/** One entry per field with a line to show: a round of amendments can touch the same field several times. */
function byField(changes: Fields[], currency: string, known: (line: string) => boolean) {
  const rows = new Map<string, { removed: string[]; added: string[] }>()
  for (const change of changes) {
    const field = text(change.field)
    const { removed, added } = changed(field, change.before, change.after, currency)
    const row = rows.get(field) ?? { removed: [], added: [] }
    rows.set(field, { removed: [...row.removed, ...removed], added: [...row.added, ...added] })
  }
  return [...rows]
    .map(([field, { removed, added }]) => ({ field, removed: removed.filter(known), added: added.filter(known) }))
    .filter(({ removed, added }) => removed.length + added.length > 0)
}

const SHORT = 40

function Change({ before, after }: { before: string[]; after: string[] }) {
  const [open, setOpen] = useState(false)
  if ([...before, ...after].every(isCode))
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
                <del>
                  <Cited words={line} />
                </del>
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
          {withoutCodes(before.join('; '))}
        </del>
      )}{' '}
      <ins>
        <span className={before.length > 0 ? 'visually-hidden' : undefined}>{before.length > 0 ? 'Now: ' : 'Added: '}</span>
        {withoutCodes(after.join('; ')) || 'Nothing'}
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
        {text(decision.cure) && <p>What would cure it: <Cited words={text(decision.cure)} /></p>}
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
      {text(value.issue_summary) && <p>Issue: <Cited words={text(value.issue_summary)} /></p>}
      {answers.length > 0 && <p>Answer to the veto: <Cited words={answers.join(' ')} /></p>}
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
