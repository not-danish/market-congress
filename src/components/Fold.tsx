import { useId, useState, type ReactNode } from 'react'

/** A name that opens what is under it. */
export function Fold({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <button type="button" className="opens" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {name}
      </button>
      <div id={id} hidden={!open}>
        {children}
      </div>
    </>
  )
}

/** The closed list at the end of both pages. */
export function HowItWorks({ lines, children }: { lines: string[]; children?: ReactNode }) {
  return (
    <section className="works" aria-label="How it works">
      <Fold name="How it works">
        <ul>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Fold>
      {children}
    </section>
  )
}
