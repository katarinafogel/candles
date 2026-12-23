import { ChakraProvider } from '@chakra-ui/react'
import { system } from '@shared/theme'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { WorkshopCreateMenu } from '../WorkshopCreateMenu'

const actions = [
  { id: 'ready', label: 'Добавить готовый', icon: 'ready', to: '/holders/new' },
  { id: 'batch', label: 'Новый замес', icon: 'batch', onSelect: () => {} },
] as const

const render = (defaultOpen = false) => renderToStaticMarkup(<ChakraProvider value={system}>
  <MemoryRouter><WorkshopCreateMenu label="Добавить подсвечник" actions={actions} defaultOpen={defaultOpen} /></MemoryRouter>
</ChakraProvider>)

describe('Workshop creation menu', () => {
  it('presents one named trigger and keeps the menu closed initially', () => {
    const html = render()
    expect(html).toMatch(/<button(?=[^>]*aria-label="Добавить подсвечник")(?=[^>]*aria-expanded="false")/)
    expect(html).not.toContain('role="menuitem"')
    expect(html).not.toMatch(/class="inkwell-create-menu__scrim"[^>]*data-open/)
  })

  it('can show a route and a dialog action as distinct menu items over a scrim', () => {
    const html = render(true)
    expect(html).toContain('class="inkwell-create-menu__scrim"')
    expect(html).toMatch(/<a(?=[^>]*role="menuitem")(?=[^>]*href="\/holders\/new")[^>]*>/)
    expect(html).toMatch(/<button[^>]*role="menuitem"[^>]*>.*Новый замес/s)
  })
})
