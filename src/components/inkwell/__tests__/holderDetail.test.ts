import { describe, expect, it } from 'vitest'
import type { StageEntry } from '@workshop-core/types'
import { holderDetailBack, holderTimeline } from '../holderDetail'

const entry = (stage: string, extra: Partial<StageEntry> = {}): StageEntry => ({
  stage, date: '2026-11-23T10:30:00Z', consumption: [], ...extra,
})

describe('holder detail presentation', () => {
  it('keeps newest entries first, even when several transitions have the same timestamp', () => {
    const original = [entry('cast'), entry('priming', { skipped: true }), entry('varnishingIn')]
    expect(holderTimeline(original, 'varnishingIn', false).map(x => [x.entry.stage, x.mark]))
      .toEqual([['varnishingIn', 'current'], ['cast', 'done']])
    expect(holderTimeline(original, 'varnishingIn', true).map(x => x.mark))
      .toEqual(['current', 'skipped', 'done'])
    expect(original[0].stage).toBe('cast')
  })

  it('marks ready, used, and defect events as terminal and names manually added holders', () => {
    expect(holderTimeline([entry('ready', { comment: 'добавлен готовым' })], 'ready', false)[0])
      .toMatchObject({ label: 'Добавлен готовым', mark: 'done', comment: undefined })
    expect(holderTimeline([entry('used')], 'used', false)[0].mark).toBe('done')
    expect(holderTimeline([entry('defect', { params: { reason: 'pour' } })], 'defect', false)[0].label)
      .toMatch(/^Брак · /)
  })

  it('interleaves recorded skips with finished and current stages, without inventing events', () => {
    const original = [entry('dried'), entry('priming', { skipped: true }),
      entry('primingDrying', { skipped: true }), entry('painted'),
      entry('varnishingOut', { skipped: true }), entry('dampers')]
    const shown = holderTimeline(original, 'dampers', true)
    expect(shown.map(x => [x.entry.stage, x.mark])).toEqual([
      ['dampers', 'current'], ['varnishingOut', 'skipped'], ['painted', 'done'],
      ['primingDrying', 'skipped'], ['priming', 'skipped'], ['dried', 'done'],
    ])
    expect(holderTimeline(original, 'dampers', false).map(x => x.entry.stage))
      .toEqual(['dampers', 'painted', 'dried'])
  })

  it('returns to the holder list with its original filters only', () => {
    expect(holderDetailBack({ back: '/holders?stage=cast&q=P-1' })).toBe('/holders?stage=cast&q=P-1')
    expect(holderDetailBack(null)).toBe('/holders')
    expect(holderDetailBack({ back: '/holders/P-1/edit' })).toBe('/holders')
    expect(holderDetailBack({ back: '//example.org' })).toBe('/holders')
  })
})
