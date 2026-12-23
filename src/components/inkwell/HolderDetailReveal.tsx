import type { ReactNode } from 'react'
import './holder-detail-reveal.css'

/** Keep the content mounted so closing can animate as well as opening. */
export function HolderDetailReveal({ open, id, children, afterOpen }: {
  open: boolean
  id?: string
  children: ReactNode
  afterOpen?: () => void
}) {
  return (
    <div id={id} className="holder-detail__reveal" data-open={open || undefined}
      aria-hidden={open ? undefined : true} {...(open ? {} : { inert: '' })}
      onTransitionEnd={afterOpen ? (event) => {
        if (open && event.target === event.currentTarget && event.propertyName === 'grid-template-rows') afterOpen()
      } : undefined}>
      <div className="holder-detail__reveal-mask">{children}</div>
    </div>
  )
}
