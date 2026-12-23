import { Menu, Portal } from '@chakra-ui/react'
import { useState } from 'react'
import { LuBeaker, LuBox } from 'react-icons/lu'
import { Link } from 'react-router-dom'
import { InkwellButton } from './Controls'
import crow from './assets/holders-empty-crow.svg'
import search from './assets/holders-empty-search.svg'
import './holder-empty.css'

export function HolderEmptyState({ kind }: { kind: 'no-items' | 'no-results' }) {
  const noItems = kind === 'no-items'
  return (
    <div className="inkwell-holder-empty" role="status">
      <img src={noItems ? crow : search} alt="" width={64} height={64} />
      <h1>{noItems ? 'Здесь пока нет подсвечников' : 'Ничего не найдено'}</h1>
      <p>{noItems
        ? 'Добавьте готовый подсвечник или создайте первый замес.'
        : 'Попробуйте изменить условия поиска или сбросить фильтры.'}</p>
    </div>
  )
}

export function HolderQuickAdd() {
  const [open, setOpen] = useState(false)
  return (
    <div className="inkwell-holder-add">
      {open && <div className="inkwell-holder-add__scrim" aria-hidden="true" />}
      <Menu.Root open={open} onOpenChange={({ open }) => setOpen(open)}
        positioning={{ placement: 'top-end', gutter: 12, strategy: 'fixed' }}>
        <Menu.Trigger asChild>
          <InkwellButton tone="primary" className="inkwell-holder-add__trigger" aria-label="Меню добавления">
            <span aria-hidden="true">+</span>
          </InkwellButton>
        </Menu.Trigger>
        <Portal>
          <Menu.Positioner className="inkwell">
            <Menu.Content className="inkwell-holder-add__menu" aria-label="Добавить подсвечник">
              <Menu.Item asChild value="ready">
                <Link to="/holders/new"><LuBox aria-hidden="true" />Добавить готовый</Link>
              </Menu.Item>
              <Menu.Item asChild value="mix">
                <Link to="/mixes/new"><LuBeaker aria-hidden="true" />Новый замес</Link>
              </Menu.Item>
            </Menu.Content>
          </Menu.Positioner>
        </Portal>
      </Menu.Root>
    </div>
  )
}
