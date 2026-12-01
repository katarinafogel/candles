import { describe, expect, it } from 'vitest'
import reducer, { actions, initialData, type MixPayload } from '../../store/dataSlice'
import { stockOf } from '../calc'
import type { DataState, MixPart } from '../../types'

const DATE = '2026-11-20T10:00:00.000Z'

const part = (materialId: string | undefined, pct: number, factG: number): MixPart => ({ materialId, pct, calcG: factG, factG })

/** One mortar of 1000 g of plaster + 10 g plasticizer + 2 g defoamer + 50 g dye, cast in whatever forms are given. */
const mixPayload = (moldIds: string[]): MixPayload => ({
  date: DATE,
  moldIds,
  mix: {
    water: part(undefined, 25, 0),
    plaster: part('G-PLASTER', 75, 1000),
    plasticizer: part('G-PLAST', 1, 10),
    defoamer: part('G-DEFOAM', 0.1, 2),
    dye: { ...part('G-DYE', 5, 50), color: 'терракота', form: 'solid' },
    density: 1.82,
    lossPct: 5,
    comment: '',
  },
})

const mold = (id: string, waterVolumeMl: number) =>
  actions.upsertMold({ id, name: id, purpose: 'holder', copies: 5, waterVolumeMl, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' })

const material = (id: string, category: 'plaster' | 'plasticizer' | 'defoamer' | 'plasterDye', qty: number) =>
  actions.upsertMaterial({ id, category, name: id, maker: '', unit: 'g', review: '', toBuy: false, initialQty: qty })

const START: Record<string, number> = { 'G-PLASTER': 5000, 'G-PLAST': 100, 'G-DEFOAM': 20, 'G-DYE': 200 }

/** A workshop with two forms and the mortar materials in stock. */
function base(): DataState {
  let s = initialData
  for (const a of [mold('M-001', 100), mold('M-002', 250)]) s = reducer(s, a)
  for (const a of [material('G-PLASTER', 'plaster', START['G-PLASTER']), material('G-PLAST', 'plasticizer', START['G-PLAST']), material('G-DEFOAM', 'defoamer', START['G-DEFOAM']), material('G-DYE', 'plasterDye', START['G-DYE'])]) s = reducer(s, a)
  return s
}

const stock = (s: DataState, id: string) => stockOf(s.materials[id])

describe('createMix с формами на остатки', () => {
  it('списывает ровно factG, сколько бы форм ни доливали', () => {
    // Формы шага 1 (2 x M-001) плюс форма на остатки (M-002) — раствор делится на всех.
    const s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-001', 'M-002'])))
    const mix = s.mixes['G-0001']
    expect(mix.holderIds).toHaveLength(3)
    for (const [id, factG] of Object.entries({ 'G-PLASTER': 1000, 'G-PLAST': 10, 'G-DEFOAM': 2, 'G-DYE': 50 })) {
      expect(stock(s, id)).toBeCloseTo(START[id] - factG, 1)
    }
  })
})

describe('cancelMix', () => {
  it('возвращает склад, убирает замес и его подсвечники', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-001', 'M-002'])))
    expect(s.mixes['G-0001']).toBeTruthy()
    expect(Object.keys(s.holders)).toEqual(['P-0001', 'P-0002', 'P-0003'])
    s = reducer(s, actions.cancelMix({ id: 'G-0001', date: DATE }))
    expect(s.mixes['G-0001']).toBeUndefined()
    expect(Object.keys(s.holders)).toEqual([])
    for (const id of Object.keys(START)) expect(stock(s, id)).toBeCloseTo(START[id], 1)
  })

  it('не трогает подсвечник, ушедший дальше, и оставляет его списания', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-001'])))
    // P-0001 прошёл сушку — его работа уже сделана; P-0002 ещё сохнет.
    s = reducer(s, actions.advanceHolders({ ids: ['P-0001'], date: '2026-11-23T10:00:00.000Z', params: { step: 'dried', dryEnd: '2026-11-23T10:00:00.000Z' } }))
    s = reducer(s, actions.cancelMix({ id: 'G-0001', date: DATE }))
    expect(Object.keys(s.holders)).toEqual(['P-0001'])
    expect(s.holders['P-0001'].stage).toBe('dried')
    expect(s.holders['P-0001'].mixId).toBe('G-0001')
    expect(s.mixes['G-0001']).toBeUndefined()
    // Половина раствора ушла на тот подсвечник, который остался.
    expect(stock(s, 'G-PLASTER')).toBeCloseTo(START['G-PLASTER'] - 500, 1)
    expect(stock(s, 'G-DYE')).toBeCloseTo(START['G-DYE'] - 25, 1)
  })

  it('молчит, когда замеса нет', () => {
    const s = reducer(base(), actions.cancelMix({ id: 'G-9999', date: DATE }))
    expect(Object.keys(s.mixes)).toEqual([])
    expect(Object.keys(s.holders)).toEqual([])
    for (const id of Object.keys(START)) expect(stock(s, id)).toBeCloseTo(START[id], 1)
  })
})
