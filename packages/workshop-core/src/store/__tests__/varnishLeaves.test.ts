import { describe, expect, it } from 'vitest'
import reducer, { actions, initialData } from '../dataSlice'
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
  const dry = (x: DataState, id: string) => reducer(x, actions.advanceHolders({ ids: [id], date, params: { step: 'dried', dryEnd: date } }))
  return { s: dry(dry(s, a), b), a, b }
}

const uses = (s: DataState, id: string) => s.materials[id].movements.filter((m) => m.kind === 'use')

describe('varnish leaves ask for the varnish', () => {
  it('keeps the chosen varnish on the item without closing the stage or spending stock', () => {
    const { s, a } = ready()
    const x = reducer(s, actions.setVarnishLayers({ id: a, done: 2, materialId: 'lac', date }))
    expect(x.holders[a]).toMatchObject({ stage: 'dried', layersDone: 2, varnishIn: { materialId: 'lac', layers: 2 } })
    expect(uses(x, 'lac')).toEqual([])
  })

  it('finishes the stage with the varnish this item was told about', () => {
    const { s, a } = ready()
    let x = reducer(s, actions.setVarnishLayers({ id: a, done: 2, materialId: 'lac', date }))
    x = reducer(x, actions.setVarnishLayers({ id: a, done: 5, date }))
    const ml = x.settings.varnishMlPerLayer * x.settings.varnishInLayers
    expect(x.holders[a]).toMatchObject({ stage: 'varnishIn', varnishIn: { materialId: 'lac' } })
    expect(x.holders[a].layersDone).toBeUndefined()
    expect(uses(x, 'lac').reduce((n, m) => n + -m.qty, 0)).toBe(ml)
  })

  it('finishes the stage on the last varnish of the journal if this item never answered', () => {
    const { s, a, b } = ready()
    let x = reducer(s, actions.setVarnishLayers({ id: a, done: 5, materialId: 'lac', date }))
    x = reducer(x, actions.setVarnishLayers({ id: b, done: 5, date }))
    expect(x.holders[b]).toMatchObject({ stage: 'varnishIn', varnishIn: { materialId: 'lac' } })
    expect(uses(x, 'lac')).toHaveLength(2)
  })

  it('falls back to the last varnish of the journal when this item never named one', () => {
    const { s, a, b } = ready()
    let x = reducer(s, actions.setVarnishLayers({ id: a, done: 5, materialId: 'lac', date }))
    x = reducer(x, actions.setVarnishLayers({ id: b, done: 5, date }))
    expect(x.holders[a].varnishIn?.materialId).toBe('lac')
    expect(x.holders[b].varnishIn?.materialId).toBe('lac')
    expect(uses(x, 'lac')).toHaveLength(2)
  })

  it('answers once: a tick without a question keeps the varnish the item was given', () => {
    let { s, a } = ready()
    s = reducer(s, actions.setVarnishLayers({ id: a, done: 2, materialId: 'lac', date }))
    const x = reducer(s, actions.setVarnishLayers({ id: a, done: 3, date }))
    expect(x.holders[a]).toMatchObject({ stage: 'dried', layersDone: 3, varnishIn: { materialId: 'lac', layers: 3 } })
    expect(uses(x, 'lac')).toEqual([])
  })

  it('«no material» is an answer too: the stage closes on the journal varnish', () => {
    const { s, a, b } = ready()
    let x = reducer(s, actions.setVarnishLayers({ id: a, done: 5, materialId: 'lac', date }))
    x = reducer(x, actions.setVarnishLayers({ id: b, done: 2, materialId: null, date }))
    expect(x.holders[b]).toMatchObject({ stage: 'dried', layersDone: 2, varnishIn: { layers: 2 } })
    expect(x.holders[b].varnishIn?.materialId).toBeUndefined()
    expect(uses(x, 'lac')).toHaveLength(1)
    x = reducer(x, actions.setVarnishLayers({ id: b, done: 5, date }))
    expect(x.holders[b].varnishIn?.materialId).toBe('lac')
  })

  it('taking a layer back never asks and never invents an answer', () => {
    const { s, a } = ready()
    const x = reducer(s, actions.setVarnishLayers({ id: a, done: 3, date }))
    expect(x.holders[a]).toMatchObject({ stage: 'dried', layersDone: 3 })
    expect(x.holders[a].varnishIn).toBeUndefined()
  })

  it('a leaf sets exactly the count it is given, even lower than the item had', () => {
    const { s, a } = ready()
    let x = reducer(s, actions.setVarnishLayers({ id: a, done: 4, materialId: 'lac', date }))
    x = reducer(x, actions.setVarnishLayers({ id: a, done: 2, date }))
    expect(x.holders[a]).toMatchObject({ stage: 'dried', layersDone: 2, varnishIn: { materialId: 'lac', layers: 2 } })
    expect(uses(x, 'lac')).toEqual([])
  })

  it('takes a layer back with the stage and returns the varnish to stock', () => {
    const { s, a } = ready()
    let x = reducer(s, actions.setVarnishLayers({ id: a, done: 5, materialId: 'lac', date }))
    x = reducer(x, actions.undoHolder({ id: a, date }))
    expect(x.holders[a]).toMatchObject({ stage: 'dried', layersDone: 4 })
    expect(x.holders[a].varnishIn).toBeUndefined()
    const mv = x.materials['lac'].movements.filter((m) => m.kind !== 'inventory')
    expect(mv.map((m) => m.kind)).toEqual(['use', 'return'])
    expect(mv.reduce((n, m) => n + m.qty, 0)).toBe(0)
  })
})
