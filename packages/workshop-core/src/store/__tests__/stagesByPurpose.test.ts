import { describe, expect, it } from 'vitest'
import reducer, { actions, initialData, nextHolderStage } from '../dataSlice'
import { holderNextTitle, holderStageLabel, holderStageShort } from '../../lib/labels'
import type { Holder, HolderStage, PlasterPurpose } from '../../types'

const cast = (purpose: PlasterPurpose, stage: HolderStage): Holder =>
  ({
    id: 'P-0001',
    moldId: 'M-001',
    purpose,
    stage,
    dryStart: '2026-10-25T10:00:00.000Z',
    history: [{ stage, date: '2026-10-25T10:00:00.000Z', consumption: [] }],
  }) as Holder

const part = { pct: 0, calcG: 0, factG: 0 }
const mix = { plaster: part, water: part, plasticizer: part, defoamer: part, dye: part, density: 1.82, comment: '' }

/** One plaster mold of this purpose plus a cast taken from it. */
function oneCast(purpose: PlasterPurpose) {
  let s = reducer(initialData, actions.upsertMold({ name: 'Форма', purpose, copies: 1, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' }))
  s = reducer(s, actions.createMix({ date: '2026-10-25T10:00:00.000Z', moldIds: ['M-001'], mix }))
  return { s, id: Object.keys(s.holders)[0] }
}

describe('stages by mold purpose', () => {
  it('gives the inner varnish only to a holder', () => {
    expect(nextHolderStage(cast('holder', 'dried'))).toBe('varnishIn')
    expect(nextHolderStage(cast('dish', 'dried'))).toBe('painted')
    expect(nextHolderStage(cast('figurine', 'dried'))).toBe('painted')
  })

  it('keeps dampers, a wick and a pour for holders', () => {
    expect(nextHolderStage(cast('holder', 'varnishOut'))).toBe('dampers')
    expect(nextHolderStage(cast('dish', 'varnishOut'))).toBe('done')
    expect(nextHolderStage(cast('holder', 'dampers'))).toBe('wicked')
    expect(nextHolderStage(cast('dish', 'dampers'))).toBeUndefined()
  })

  it('names the next step after the item and drops the promise from the drying label', () => {
    expect(holderNextTitle({ stage: 'dried', purpose: 'holder' })).toBe('Лак внутри')
    expect(holderNextTitle({ stage: 'dried', purpose: 'dish' })).toBe('Роспись')
    expect(holderNextTitle({ stage: 'dried', purpose: 'figurine' })).toBe('Роспись')
    expect(holderNextTitle({ stage: 'varnishOut', purpose: 'figurine' })).toBe('Готово')
    expect(holderStageLabel.dried).toBe('Высох')
    expect(holderStageShort.dried).toBe('Высох')
  })

  it('walks a dish from drying to done without an inner varnish', () => {
    const date = '2026-10-26T10:00:00.000Z'
    const { s, id } = oneCast('dish')
    let x = reducer(s, actions.advanceHolders({ ids: [id], date, params: { step: 'dried', dryEnd: date } }))
    expect(x.holders[id].stage).toBe('dried')
    // An old screen asking for the inner varnish moves nothing.
    x = reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'varnishIn', layers: 3 } }))
    expect(x.holders[id].stage).toBe('dried')
    x = reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'painted', skip: true, description: '', paints: [] } }))
    expect(x.holders[id].stage).toBe('painted')
    x = reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'varnishOut', layers: 2 } }))
    expect(x.holders[id]).toMatchObject({ stage: 'varnishOut', varnishOut: { layers: 2 } })
    x = reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'done' } }))
    expect(x.holders[id].stage).toBe('done')
  })

  it('still varnishes a holder inside', () => {
    const date = '2026-10-26T10:00:00.000Z'
    const { s, id } = oneCast('holder')
    let x = reducer(s, actions.advanceHolders({ ids: [id], date, params: { step: 'dried', dryEnd: date } }))
    x = reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'varnishIn', layers: 5 } }))
    expect(x.holders[id]).toMatchObject({ stage: 'varnishIn', varnishIn: { layers: 5 } })
  })

  it('takes no stock for an outer varnish without a material', () => {
    const date = '2026-10-26T10:00:00.000Z'
    const { s, id } = oneCast('dish')
    let x = reducer(s, actions.advanceHolders({ ids: [id], date, params: { step: 'dried', dryEnd: date } }))
    x = reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'painted', skip: true, description: '', paints: [] } }))
    x = reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'varnishOut', materialId: 'gone', layers: 3 } }))
    expect(x.holders[id].varnishOut).toEqual({ materialId: 'gone', layers: 3 })
    expect(Object.values(x.materials).flatMap((m) => m.movements)).toEqual([])
  })
})
