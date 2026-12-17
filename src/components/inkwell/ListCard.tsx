import type { CSSProperties, ReactNode } from 'react'
import './list.css'

export function InkwellTicket({ title, meta, color, swatch, badge, selected, selection, children, footer, danger }: {
  title: ReactNode
  meta: ReactNode
  color?: string
  swatch?: string
  badge: ReactNode
  selected?: boolean
  selection?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  danger?: boolean
}) {
  return (
    <article className="inkwell-ticket" data-selected={selected || undefined} data-danger={danger || undefined}>
      <div className="inkwell-ticket__body">
        <header className="inkwell-ticket__header">
          {selection}
          <span className="inkwell-ticket__icon" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="30" height="30" fill="none">
              <path d="M16 2.5c2.2 8.3 5.2 11.3 13.5 13.5-8.3 2.2-11.3 5.2-13.5 13.5C13.8 21.2 10.8 18.2 2.5 16 10.8 13.8 13.8 10.8 16 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </span>
          <div className="inkwell-ticket__heading">
            <h2>{title}</h2>
            <p className="inkwell-ticket__meta">{meta}</p>
            {color && <p className="inkwell-ticket__color">
              <span aria-hidden="true" className="inkwell-ticket__swatch"
                style={swatch ? { "--swatch": swatch } as CSSProperties : undefined} />{color}
            </p>}
          </div>
        </header>
        <div className="inkwell-ticket__badge">{badge}</div>
        <div className="inkwell-ticket__details">{children}</div>
      </div>
      {footer && <>
        <div aria-hidden="true" className="inkwell-ticket__perforation" />
        <div className="inkwell-ticket__actions">{footer}</div>
      </>}
    </article>
  )
}

export function InkwellProgress({ label, value, caption, detail }: {
  label: string
  value: number
  caption: string
  detail: string
}) {
  return (
    <div className="inkwell-progress">
      <span>{caption}</span>
      <progress value={value} max={1} aria-label={label} />
      <span>{detail}</span>
    </div>
  )
}
