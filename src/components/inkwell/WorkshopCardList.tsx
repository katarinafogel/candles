import { useEffect, useRef, type ReactNode } from 'react'

/** The desktop shell scrolls this region without moving the title or filters. */
export function WorkshopCardList({ label, resetKey, children }: {
  label: string
  resetKey: string
  children: ReactNode
}) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [resetKey])

  return (
    <div ref={list} className="workshop-card-list" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  )
}
