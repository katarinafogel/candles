import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { initialData } from '@workshop-core/store/dataSlice'
import type { Holder } from '@workshop-core/types'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { HolderControls } from '../../HolderControls'
import { holderStepNeedsInput } from '../../HolderStepDialog'
import { InkwellButton, InkwellField, InkwellInput } from '../Controls'

vi.mock('../../../store', () => ({
  useAppDispatch: () => vi.fn(),
  useData: () => initialData,
}))

const render = (children: ReactNode) =>
  renderToStaticMarkup(<ChakraProvider value={defaultSystem}>{children}</ChakraProvider>)

describe('Inkwell controls', () => {
  it('associates the label and error with the editable field', () => {
    const html = render(
      <InkwellField label="Электронная почта" error="Введите почту">
        <InkwellInput name="email" type="email" required placeholder="name@example.com" />
      </InkwellField>,
    )
    const inputId = html.match(/<input[^>]+\bid="([^"]+)"/)?.[1]
    const errorTag = html.match(/<[^>]+data-part="error-text"[^>]*>/)?.[0]
    const errorId = errorTag?.match(/\bid="([^"]+)"/)?.[1]
    expect(inputId).toBeTruthy()
    expect(errorId).toBeTruthy()
    expect(html).toContain(`for="${inputId}"`)
    expect(html).toContain(`aria-describedby="${errorId}"`)
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('placeholder="name@example.com"')
    expect(html).not.toContain('value="name@example.com"')
  })

  it('keeps secondary and text actions from submitting a form by default', () => {
    const html = render(<InkwellButton tone="secondary">Google</InkwellButton>)
    expect(html).toContain('type="button"')
    expect(html).toContain('data-inkwell-tone="secondary"')
    expect(render(<InkwellButton tone="text" disabled>Войти</InkwellButton>)).toContain('disabled=""')
    expect(render(<InkwellButton tone="primary" type="submit">Войти</InkwellButton>)).toContain('type="submit"')
  })

  it('shows layer buttons in the selection bar for one or several items, but never on the card', () => {
    const holder: Holder = {
      id: 'P-0001', moldId: 'M-0001', purpose: 'holder', stage: 'drying',
      dryStart: '2026-12-17', history: [],
    }
    const drying = render(<HolderControls items={[holder]} card appearance="inkwell" />)
    expect(drying).toMatch(/<button[^>]+disabled=""[^>]*>Пропустить<\/button>/)
    const dryingSelection = render(<HolderControls items={[holder]} appearance="inkwell" />)
    expect(dryingSelection).not.toContain('aria-label="Слой 1"')

    const coating = { ...holder, stage: 'varnishingIn' as const }
    const card = render(<HolderControls items={[coating]} card appearance="inkwell" />)
    expect(card).toMatch(/<button(?![^>]*disabled)[^>]*>Пропустить<\/button>/)
    expect(card).not.toContain('aria-label="Слой 1"')

    const selection = render(<HolderControls items={[{ ...coating, layersDone: 2 }]} appearance="inkwell" />)
    expect(selection).toMatch(/<button[^>]+disabled=""[^>]*>Пропустить<\/button>/)
    expect(selection).toContain('aria-label="Слой 2" aria-pressed="true"')
    expect(selection).toContain('aria-label="Слой 3" aria-pressed="false"')

    const bulk = render(<HolderControls items={[coating, { ...coating, id: 'P-0002' }]} appearance="inkwell" />)
    expect(bulk).toContain('aria-label="Слой 1"')
  })

  it('offers both ready actions on a figurine and gates bulk transitions by stage', () => {
    const figurine: Holder = {
      id: 'P-0001', moldId: 'M-0001', purpose: 'figurine', stage: 'ready',
      dryStart: '', history: [],
    }
    const card = render(<HolderControls items={[figurine]} card appearance="inkwell" />)
    expect(card).toMatch(/>Подарить<\/button>/)
    expect(card).toMatch(/>Сделать свечу<\/button>/)

    const mixed = render(<HolderControls items={[figurine, { ...figurine, id: 'P-0002', stage: 'drying' }]} appearance="inkwell" />)
    expect(mixed).toContain('Выберите изделия на одном этапе.')
    expect(mixed).not.toMatch(/>(Дальше|Подарить|Пропустить)<\/button>/)
  })

  it('requires input when a single transition enters a material or finishing stage', () => {
    for (const step of ['priming', 'varnishingIn', 'varnishingOut', 'painted', 'hardware', 'dampers'] as const) {
      expect(holderStepNeedsInput(step)).toBe(true)
    }
    expect(holderStepNeedsInput('dried')).toBe(false)
    expect(holderStepNeedsInput('ready')).toBe(false)
  })
})
