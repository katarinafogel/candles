import { Menu, Portal } from '@chakra-ui/react'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { InkwellButton } from './Controls'
import readyIcon from './assets/create-ready.svg'
import batchIcon from './assets/create-batch.svg'
import './workshop-create-menu.css'

type CreateAction = {
  id: string
  label: string
  icon: 'ready' | 'batch' | ReactNode
} & ({ to: string; onSelect?: never } | { to?: never; onSelect: () => void })

export function WorkshopCreateMenu({ label, actions, avoid, defaultOpen = false }: {
  label: string
  actions: readonly CreateAction[]
  /** Keep the plus and the selection toolbar from covering one another. */
  avoid?: RefObject<HTMLElement>
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const anchor = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = anchor.current
    const bar = avoid?.current
    if (!el || !bar) return
    let lift = 0
    const position = () => {
      const a = el.getBoundingClientRect()
      const b = bar.getBoundingClientRect()
      const bottom = a.bottom + lift
      const top = a.top + lift
      const sameColumn = a.left < b.right + 8 && b.left < a.right + 8
      lift = sameColumn && top < b.bottom + 8 && bottom > b.top - 8 ? Math.ceil(bottom - b.top + 12) : 0
      el.style.setProperty('--create-menu-lift', `${lift}px`)
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(bar)
    window.addEventListener('resize', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      el.style.removeProperty('--create-menu-lift')
    }
  }, [avoid])

  if (!actions.length) return null
  const plus = <span aria-hidden="true">+</span>
  if (actions.length === 1) {
    const action = actions[0]
    return (
      <div className="inkwell-create-menu" ref={anchor}>
        {action.to ? (
          <InkwellButton asChild tone="primary" className="inkwell-create-menu__trigger" aria-label={action.label}>
            <Link to={action.to}>{plus}</Link>
          </InkwellButton>
        ) : (
          <InkwellButton tone="primary" className="inkwell-create-menu__trigger" aria-label={action.label} onClick={action.onSelect}>
            {plus}
          </InkwellButton>
        )}
      </div>
    )
  }
  return (
    <>
      <Portal>
        <div className="inkwell-create-menu__scrim" data-open={open || undefined} aria-hidden="true" />
      </Portal>
      <div className="inkwell-create-menu" ref={anchor} data-open={open || undefined}>
        <Menu.Root open={open} onOpenChange={event => setOpen(event.open)} lazyMount unmountOnExit
          positioning={{ placement: 'top-end', gutter: 12, strategy: 'fixed' }}>
          <Menu.Trigger asChild>
            <InkwellButton tone="primary" className="inkwell-create-menu__trigger" aria-label={label}>
              {plus}
            </InkwellButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner className="inkwell inkwell-create-menu__positioner">
              <Menu.Content className="inkwell-create-menu__items" aria-label={label}>
                {actions.map(action => {
                  const icon = action.icon === 'ready' ? <img src={readyIcon} alt="" width={16} height={16} />
                    : action.icon === 'batch' ? <img src={batchIcon} alt="" width={16} height={16} /> : action.icon
                  const content = <>{icon}<span>{action.label}</span></>
                  return action.to ? (
                    <Menu.Item key={action.id} value={action.id} asChild>
                      <Link to={action.to}>{content}</Link>
                    </Menu.Item>
                  ) : (
                    <Menu.Item key={action.id} value={action.id} onSelect={action.onSelect} asChild>
                      <button type="button">{content}</button>
                    </Menu.Item>
                  )
                })}
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </div>
    </>
  )
}
