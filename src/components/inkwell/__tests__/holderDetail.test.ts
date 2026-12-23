import { describe, expect, it } from 'vitest'
import type { StageEntry } from '@workshop-core/types'
import { holderDetailBack, holderTimeline, holderUpcomingStages } from '../holderDetail'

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

  it('previews only applicable later manufacturing stages', () => {
    expect(holderUpcomingStages({ purpose: 'figurine', stage: 'dried', history: [] }, false)).toEqual([
      'painted', 'varnishingOut', 'varnishingOutDrying', 'varnishedOut', 'dampers', 'ready',
    ])
    expect(holderUpcomingStages({ purpose: 'holder', stage: 'primed', history: [] }, true))
      .toEqual(['varnishingIn', 'varnishingInDrying', 'varnishedIn', 'painted',
        'varnishingOut', 'varnishingOutDrying', 'varnishedOut', 'hardware', 'dampers', 'ready'])
  })

  it('does not predict finished or defective workflows, or duplicate previously recorded stages', () => {
    for (const stage of ['ready', 'used', 'defect'] as const) {
      expect(holderUpcomingStages({ purpose: 'holder', stage, history: [] }, true)).toEqual([])
    }
    const history = [entry('dampers', { skipped: true }), entry('painted')]
    expect(holderUpcomingStages({ purpose: 'figurine', stage: 'varnishedOut', history }, false)).toEqual(['ready'])
  })

  it('returns to the holder list with its original filters only', () => {
    expect(holderDetailBack({ back: '/holders?stage=cast&q=P-1' })).toBe('/holders?stage=cast&q=P-1')
    expect(holderDetailBack(null)).toBe('/holders')
    expect(holderDetailBack({ back: '/holders/P-1/edit' })).toBe('/holders')
    expect(holderDetailBack({ back: '//example.org' })).toBe('/holders')
  })
})
