import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { fmtDate, fmtDateTime } from '@workshop-core/lib/calc'
import type { Holder } from '@workshop-core/types'
import { HolderDetailHistory } from '../HolderDetailHistory'

vi.mock('../../../store', () => ({ useData: () => ({ materials: {} }) }))

const date = '2026-12-17T20:00:00Z'
const holder: Holder = {
  id: 'P-0021', moldId: 'M-001', purpose: 'holder', stage: 'painted', dryStart: date,
  history: [{ stage: 'painted', date, consumption: [] }],
}

describe('holder history toggle', () => {
  it('does not render a toggle when there are no recorded skips', () => {
    const html = renderToStaticMarkup(<HolderDetailHistory holder={holder} />)
    expect(html).toContain('Покраска')
    expect(html).toContain(`>${fmtDate(date)}</p>`)
    expect(html).not.toContain(fmtDateTime(date))
    expect(html).not.toContain('Показывать пропущенные этапы')
  })

  it('renders a collapsed toggle when the history has a skipped stage', () => {
    const skipped = { stage: 'priming', date, consumption: [], skipped: true }
    const html = renderToStaticMarkup(<HolderDetailHistory holder={{ ...holder, history: [skipped, ...holder.history] }} />)
    expect(html).toContain('Показывать пропущенные этапы')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toMatch(/<li data-mark="skipped" aria-hidden="true">.*Грунтовка/)
    expect(html.indexOf('Покраска')).toBeLessThan(html.indexOf('Грунтовка'))
  })
})
