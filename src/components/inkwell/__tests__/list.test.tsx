import { ChakraProvider } from '@chakra-ui/react'
import { system } from '@shared/theme'
import { Field, Select, SelectRendererProvider } from '@shared/components/ui'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InkwellTicket, InkwellProgress } from '../ListCard'
import { filterInkwellOptions, InkwellCheck, InkwellMultiFilter, InkwellSearchSelect, WorkshopSearchSelect } from '../ListFilters'
import { holderDays, holderDryingTime, holderLayerLabel, holderSwatch } from '../holderDisplay'

describe('Inkwell list controls', () => {
  it('renders an accessible partial selection and keeps popup options out of the closed DOM', () => {
    const html = renderToStaticMarkup(<>
      <InkwellCheck label="Выбрать все" checked={false} mixed onChange={() => {}} />
      <InkwellMultiFilter label="Статусы" placeholder="Все статусы"
        options={[{ id: 'drying', label: 'Сохнет' }]} values={['drying', 'ready']} onToggle={() => {}} />
    </>)
    expect(html).toContain('aria-checked="mixed"')
    expect(html).toContain('aria-label="Выбрать все"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('type="text"')
    expect(html).toContain('placeholder="Выбрано: 2"')
    expect(html).not.toContain('Сохнет')
  })

  it('reuses the searchable trigger for a single labelled material field in a scrolling form', () => {
    const html = renderToStaticMarkup(<ChakraProvider value={system}>
      <InkwellSearchSelect label="Материал" inputId="material" floating single placeholder="Выберите материал"
        values={['matte']} options={[{ id: 'matte', label: 'Матовый' }]} onToggle={() => {}} />
    </ChakraProvider>)
    expect(html).toMatch(/<input(?=[^>]*id="material")(?=[^>]*aria-label="Материал")(?=[^>]*placeholder="Матовый")[^>]*>/)
    expect(html).toContain('data-floating="true"')
  })

  it('uses a labelled search dropdown in Workshop without changing Select in other apps', () => {
    const field = <Field label="Материал" controlId="coating">
      <Select value="matte" placeholder="Выберите материал" onChange={() => {}}
        options={[{ value: 'matte', label: 'Матовый' }]} />
    </Field>
    const workshop = renderToStaticMarkup(<ChakraProvider value={system}>
      <SelectRendererProvider value={WorkshopSearchSelect}>{field}</SelectRendererProvider>
    </ChakraProvider>)
    const legacy = renderToStaticMarkup(<ChakraProvider value={system}>{field}</ChakraProvider>)
    expect(workshop).toMatch(/<input(?=[^>]*id="coating")(?=[^>]*placeholder="Матовый")[^>]*>/)
    expect(workshop).not.toContain('<select')
    expect(legacy).toContain('<select')
  })

  it('matches dropdown labels and batch IDs as the user types', () => {
    const options = [
      { id: '1', label: 'Жёлтая ваза' },
      { id: '2', label: 'G-0005 · 11.12.2026' },
      { id: '3', label: 'Кит' },
    ]
    expect(filterInkwellOptions(options, '  ЖЕЛТ ')).toEqual([options[0]])
    expect(filterInkwellOptions(options, 'g-000')).toEqual([options[1]])
    expect(filterInkwellOptions(options, 'сова')).toEqual([])
    expect(filterInkwellOptions(options, ' ')).toEqual(options)
  })

  it('separates the selection and action slots from the card link and exposes progress', () => {
    const html = renderToStaticMarkup(<InkwellTicket selected selection={<button>Выбор</button>}
      title={<a href="/holders/P-0042">Кит</a>} meta="Фигурка · P-0042" color="Индиго"
      badge="Сохнет" footer={<button>Дальше</button>}
      progress={<InkwellProgress label="Сохнет" value={0.4} caption="2/5 дней" detail="До готовности: 3 дн." />} />)
    expect(html).toContain('data-selected="true"')
    expect(html).toMatch(/class="inkwell-ticket__icon" aria-hidden="true"><svg[^>]*viewBox="0 0 24 24"/)
    expect(html).toContain('<a href="/holders/P-0042">Кит</a>')
    expect(html).toContain('<button>Дальше</button>')
    expect(html).toContain('class="inkwell-ticket__progress"><div class="inkwell-progress"')
    expect(html).toContain('<progress value="0.4" max="1" aria-label="Сохнет"')
    expect(html).toContain('Индиго')
  })

  it('omits the action area for a terminal card', () => {
    const html = renderToStaticMarkup(<InkwellTicket title="Кит" meta="P-0042" badge="Использован" />)
    expect(html).not.toContain('inkwell-ticket__actions')
  })
})

describe('holder list labels', () => {
  it('uses designed or stored swatches without guessing an unknown shade', () => {
    expect(holderSwatch(' Индиго ')).toBe('#5865a8')
    expect(holderSwatch('#ABCABC')).toBe('#abcabc')
    expect(holderSwatch('Красный')).toBe('#c56666')
    expect(holderSwatch('желтый')).toBe(holderSwatch('жёлтый'))
    expect(holderSwatch('Собственный оттенок')).toBeUndefined()
  })

  it('uses coating hours and inflects the layer count', () => {
    expect(holderLayerLabel(1, 2)).toBe('1/2 слоя')
    expect(holderLayerLabel(4, 5)).toBe('4/5 слоёв')
    const start = '2026-12-10T08:00:00Z'
    const end = '2026-12-11T08:00:00Z'
    expect(holderDryingTime('varnishingOutDrying', start, end, new Date('2026-12-10T20:10:00Z')))
      .toEqual({ caption: '12/24 ч', detail: 'До готовности: 12 ч' })
  })

  it('bounds drying labels before and after the deadline', () => {
    const start = '2026-12-10'
    const end = new Date(2026, 11, 15).toISOString()
    expect(holderDays(start, end, new Date(2026, 11, 9))).toEqual({ elapsed: 0, total: 5, remaining: 5 })
    expect(holderDays(start, end, new Date(2026, 11, 12))).toEqual({ elapsed: 2, total: 5, remaining: 3 })
    expect(holderDays(start, end, new Date(2026, 11, 16))).toEqual({ elapsed: 5, total: 5, remaining: 0 })
  })
})
