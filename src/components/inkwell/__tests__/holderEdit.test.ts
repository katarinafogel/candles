import { describe, expect, it } from 'vitest'
import { holderToForm } from '@workshop-core/lib/itemForms'
import type { Holder, StageEntry } from '@workshop-core/types'
import { holderEditChanges, holderEditDay, holderEditStages, holderStageConsumptionFields } from '../holderEdit'

const date = '2026-12-11T13:31:00'
const entry = (stage: StageEntry['stage'], skipped?: boolean): StageEntry => ({ stage, date, skipped, consumption: [] })
const h: Holder = {
  id: 'P-1', moldId: 'M-1', purpose: 'holder', stage: 'priming', mixId: 'G-1',
  dryStart: date, dryEnd: date, history: [entry('cast'), entry('priming')],
  primer: { materialId: 'base', layers: 2 },
}

describe('Inkwell holder edit', () => {
  it('shows only relevant reached, recorded or already filled stages, in workflow order', () => {
    expect(holderEditStages(h, true).map(x => x.stage)).toEqual(['priming'])
    const later: Holder = { ...h, stage: 'varnishingOut', history: [...h.history, entry('painted', true), entry('varnishingOut')], dampers: { count: 1 } }
    expect(holderEditStages(later, false)).toEqual([
      { stage: 'priming', skipped: false },
      { stage: 'painted', skipped: true },
      { stage: 'varnishingOut', skipped: false },
      { stage: 'dampers', skipped: false },
    ])
  })

  it('keeps recorded quantities numeric and derives units from the historical stock entries', () => {
    const coated: Holder = { ...h, history: [...h.history, {
      ...entry('varnishingOutDrying'), consumption: [{ materialId: 'lacquer', qty: 15.5 }, { decorId: 'decoration', qty: 2 }, { materialId: 'removed', qty: 1 }],
    }] }
    expect(holderStageConsumptionFields(coated, 'varnishingOut', { lacquer: { unit: 'ml' } })).toEqual([
      { qty: 15.5, unit: 'ml' }, { qty: 2, unit: 'pcs' }, { qty: 1, unit: undefined },
    ])
  })

  it('allows completing missing details for a manually added item within its purpose', () => {
    const manual: Holder = { ...h, stage: 'ready', purpose: 'figurine', premade: true, history: [entry('ready')] }
    expect(holderEditStages(manual, false).map(x => x.stage)).toEqual(['priming', 'painted', 'varnishingOut', 'dampers'])
  })

  it('saves only changed fields and cannot rewrite a linked recipe', () => {
    const initial = holderToForm(h)
    expect(holderEditChanges(h, initial, initial, 1.5, { dryStart: date.slice(0, 10), dryEnd: date.slice(0, 10) })).toEqual({})
    expect(holderEditChanges(h, initial, { ...initial, comment: ' заметка ', dyeColor: 'красный' }, 1.5, { dryStart: '', dryEnd: '' }))
      .toEqual({ comment: 'заметка' })
  })

  it('preserves an unchanged timestamp and uses local midnight for a newly selected day', () => {
    const finish = holderEditDay('2026-12-12', date)
    expect(finish && new Date(finish).getHours()).toBe(0)
    expect(holderEditDay('2026-12-11', date)).toBeUndefined()
    expect(holderEditDay('2026-02-31', date)).toBeUndefined()
    expect(holderEditDay('', date)).toBeUndefined()
  })
})
