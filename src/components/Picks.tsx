import { useEffect, useRef, useState } from 'react'
import { useSlider } from '../hooks/useSlider.ts'
import { companyName, percentMove, probability } from '../lib/format.ts'
import { listLabel, statusLabel } from '../lib/labels.ts'
import { billKey } from '../lib/logic.ts'
import { outlook } from '../lib/move.ts'
import type { Bill } from '../lib/types.ts'
import { Direction } from './Direction.tsx'

/** Up to this many predictions get a big row each. A session can publish 16. */
const ROOMY = 5

interface Props {
  bills: Bill[]
  selected: string | undefined
  onSelect: (bill: Bill) => void
}

const isMedium = (bill: Bill) => bill.list?.endsWith('_MEDIUM') ?? false
/** "NASDAQ", or "NASDAQ, 1 to 2 week buy" for the longer predictions. */
const market = (bill: Bill) => (isMedium(bill) ? listLabel(bill.list) : (bill.exchange ?? listLabel(bill.list)))

export function Picks({ bills, selected, onSelect }: Props) {
  const picks = bills.filter((bill) => bill.published)
  const rest = bills.filter((bill) => !bill.published)
  const many = picks.length > ROOMY
  const marker = useSlider('.pick[aria-pressed="true"]')
  const button = (bill: Bill) => (
    <button
      key={bill.id}
      type="button"
      className="pick"
      data-bill={billKey(bill)}
      aria-pressed={bill.id === selected}
      onClick={() => onSelect(bill)}
    >
      <Facts bill={bill} />
    </button>
  )

  return (
    <div className="picks" data-many={many || undefined}>
      {picks.length === 0 && <p className="quiet">No predictions were published in this session.</p>}
      <div className="list" role="group" aria-label="Predictions">
        <span className="glide" ref={marker} />
        {many
          ? [...Map.groupBy(picks, market)].map(([name, some]) => (
              <div className="set" key={name}>
                <p className="group">
                  <b>{name}</b>
                  <span>If right</span>
                  <span>Chance</span>
                </p>
                {some.map(button)}
              </div>
            ))
          : picks.map(button)}
      </div>
      {rest.length > 0 && <Others bills={rest} selected={selected} onSelect={onSelect} />}
    </div>
  )
}

function Facts({ bill }: { bill: Bill }) {
  const { published } = bill
  const { chance, right, wrong } = outlook(bill)
  const kind = [isMedium(bill) && '1 to 2 week buy', bill.status === 'MUST_PASS' && 'Must-pass pick'].filter(Boolean).join(', ')
  return (
    <>
      <span>
        <b>{bill.ticker}</b>
        <Direction value={bill.direction} />
        <em>{published ? [bill.name && companyName(bill.name), bill.exchange].filter(Boolean).join(', ') : statusLabel(bill.status)}</em>
        {kind && <small className="extra">{kind}</small>}
      </span>
      <span>
        <strong>{percentMove(right)}</strong>
        <small>
          <u>if right</u>
          {published && chance != null && (
            <>
              <u>, </u>
              {probability(chance)}
              <u> chance</u>
            </>
          )}
        </small>
        {published ? wrong != null && <small className="extra">{percentMove(wrong)} if wrong</small> : <small>Not published</small>}
      </span>
    </>
  )
}

/** The bills that weren't published, in a menu. The button shows the open one. */
function Others({ bills, selected, onSelect }: { bills: Bill[]; selected: string | undefined; onSelect: (bill: Bill) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const current = bills.find((bill) => bill.id === selected)

  useEffect(() => {
    if (!open) return
    const onOutside = (event: Event) => !box.current?.contains(event.target as Node) && setOpen(false)
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (box.current?.contains(document.activeElement)) toggle.current?.focus()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onOutside)
    document.addEventListener('focusin', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onOutside)
      document.removeEventListener('focusin', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="slot" ref={box}>
      <button
        type="button"
        ref={toggle}
        className={current ? 'more pick' : 'more'}
        data-open-bill={current && billKey(current)}
        aria-expanded={open}
        aria-controls="other-bills"
        onClick={() => setOpen(!open)}
      >
        {current ? <Facts bill={current} /> : `${bills.length} other ${bills.length === 1 ? 'bill' : 'bills'}`}
      </button>
      <ul className="others" id="other-bills" data-open={open || undefined}>
        {bills.map((bill) => (
          <li key={bill.id}>
            <button
              type="button"
              data-bill={billKey(bill)}
              aria-pressed={bill.id === selected}
              onClick={() => {
                toggle.current?.focus()
                setOpen(false)
                onSelect(bill)
              }}
            >
              <b>{bill.ticker}</b>
              <Direction value={bill.direction} />
              <br />
              {statusLabel(bill.status)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
