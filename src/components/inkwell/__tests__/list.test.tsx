import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InkwellTicket, InkwellProgress } from '../ListCard'
import { InkwellCheck, InkwellMultiFilter } from '../ListFilters'
import { holderCount, holderDays, holderDryingTime, holderLayerLabel, holderSwatch } from '../holderDisplay'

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
    expect(html).toContain('Выбрано: 2')
    expect(html).not.toContain('Сохнет')
  })

  it('separates the selection and action slots from the card link and exposes progress', () => {
    const html = renderToStaticMarkup(<InkwellTicket selected selection={<button>Выбор</button>}
      title={<a href="/holders/P-0042">Кит</a>} meta="Фигурка · P-0042" color="Индиго"
      badge="Сохнет" footer={<button>Дальше</button>}
      progress={<InkwellProgress label="Сохнет" value={0.4} caption="2/5 дней" detail="До готовности: 3 дн." />} />)
    expect(html).toContain('data-selected="true"')
    expect(html).toContain('<a href="/holders/P-0042">Кит</a>')
    expect(html).toContain('<button>Дальше</button>')
    expect(html).toContain('class="inkwell-ticket__progress"><div class="inkwell-progress"')
    expect(html).toContain('<progress value="0.4" max="1" aria-label="Сохнет"')
    expect(html).toContain('Индиго')
  })

  it('does not draw a ticket perforation for a card without actions', () => {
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

  it('inflects the count and bounds drying labels before and after the deadline', () => {
    expect([0, 1, 2, 11, 24].map(holderCount)).toEqual([
      '0 изделий', '1 изделие', '2 изделия', '11 изделий', '24 изделия',
    ])
    const start = '2026-12-10'
    const end = new Date(2026, 11, 15).toISOString()
    expect(holderDays(start, end, new Date(2026, 11, 9))).toEqual({ elapsed: 0, total: 5, remaining: 5 })
    expect(holderDays(start, end, new Date(2026, 11, 12))).toEqual({ elapsed: 2, total: 5, remaining: 3 })
    expect(holderDays(start, end, new Date(2026, 11, 16))).toEqual({ elapsed: 5, total: 5, remaining: 0 })
  })
})
