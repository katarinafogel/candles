import { describe, expect, it } from 'vitest'
import reducer, { actions, initialData, holderOptions, lastVarnish } from '../dataSlice'
import type { DataState } from '../../types'

const date = '2026-10-26T10:00:00.000Z'
const part = { pct: 0, calcG: 0, factG: 0 }
const mix = { plaster: part, water: part, plasticizer: part, defoamer: part, dye: part, density: 1.82, comment: '' }

/** Two holders cast from one mold, plus a varnish with stock. */
function ready(): { s: DataState; a: string; b: string } {
  let s = reducer(initialData, actions.upsertMold({ name: 'Горшок', purpose: 'holder', copies: 2, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' }))
  s = reducer(s, actions.upsertMaterial({ id: 'lac', category: 'varnishIn', name: 'Лак', maker: '', unit: 'ml', review: '', initialQty: 100 }))
  s = reducer(s, actions.createMix({ date: '2026-10-25T10:00:00.000Z', moldIds: ['M-001', 'M-001'], mix }))
  const [a, b] = Object.keys(s.holders)
  for (const step of ['drying', 'dried', 'varnishingIn'] as const)
    s = reducer(s, actions.advanceHolders({ ids: [a, b], date, params: { step, materialId: 'lac' } }))
  return { s, a, b }
}

describe('coating leaves', () => {
  it('charges each item independently only on drying, even with the last leaf checked', () => {
    const { s, a, b } = ready()
    expect(lastVarnish(s, 'varnishIn')?.materialId).toBe('lac')
    expect(holderOptions(s, Object.values(s.holders), true)).toContain('painted')
    let x = reducer(s, actions.setVarnishLayers({ id: a, done: 5, date }))
    expect(x.holders[a].stage).toBe('varnishingIn')
    expect(holderOptions(x, Object.values(x.holders), true)).toEqual([])
    x = reducer(x, actions.setVarnishLayers({ id: a, done: 2, date }))
    x = reducer(x, actions.setVarnishLayers({ id: b, done: 4, date }))
    expect(x.materials.lac.movements.filter(m => m.kind === 'use')).toHaveLength(0)
    x = reducer(x, actions.advanceHolders({ ids: [a, b], date, params: { step: 'varnishingInDrying' } }))
    expect(x.materials.lac.movements.filter(m => m.kind === 'use').map(m => m.qty)).toEqual([-10, -20])
    expect(x.holders[a].varnishIn).toEqual({ materialId: 'lac', layers: 2 })
  })

  it('skips the entire triple without a charge', () => {
    const { s, a } = ready()
    const x = reducer(s, actions.advanceHolders({ ids: [a], date, params: { step: 'painted' }, skip: true }))
    expect(x.holders[a].history.filter(e => e.skipped).map(e => e.stage).slice(-3))
      .toEqual(['varnishingIn', 'varnishingInDrying', 'varnishedIn'])
    expect(x.materials).toBe(s.materials)
  })
})
