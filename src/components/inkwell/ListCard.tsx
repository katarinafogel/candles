import type { CSSProperties, ReactNode } from 'react'
import './list.css'

export function InkwellTicket({ title, meta, color, swatch, badge, selected, selection, children, progress, footer, ready }: {
  title: ReactNode
  meta: ReactNode
  color?: string
  swatch?: string
  badge: ReactNode
  selected?: boolean
  selection?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  progress?: ReactNode
  ready?: boolean
}) {
  return (
    <article className="inkwell-ticket" data-selected={selected || undefined} data-ready={ready || undefined}>
      <div className="inkwell-ticket__body">
        <header className="inkwell-ticket__header">
          {selection}
          <span className="inkwell-ticket__icon" aria-hidden="true">✧</span>
          <div className="inkwell-ticket__heading">
            <h2>{title}</h2>
            <p className="inkwell-ticket__meta">{meta}</p>
            {color && <p className="inkwell-ticket__color">
              <span aria-hidden="true" className="inkwell-ticket__swatch"
                style={swatch ? { "--swatch": swatch } as CSSProperties : undefined} />
              <span className="inkwell-ticket__color-name">{color}</span>
            </p>}
          </div>
        </header>
        <div className="inkwell-ticket__badge">{badge}</div>
        {children && <div className="inkwell-ticket__details">{children}</div>}
        {progress && <div className="inkwell-ticket__progress">{progress}</div>}
      </div>
      {footer && <div className="inkwell-ticket__actions">{footer}</div>}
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
