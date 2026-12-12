import { describe, expect, it } from 'vitest'
import reducer, { actions, initialData, type MixPayload } from '../dataSlice'
import { stockOf } from '../../lib/calc'
import type { DataState, MixPart, MoldPurpose } from '../../types'

// Фикстуры как в mixCancel.test.ts: один раствор 1000 г гипса + 10 + 2 + 50, две-три формы, склад.

const DATE = '2026-11-20T10:00:00.000Z'

const part = (materialId: string | undefined, pct: number, factG: number): MixPart => ({ materialId, pct, calcG: factG, factG })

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

const mold = (id: string, waterVolumeMl: number, purpose: MoldPurpose = 'holder') =>
  actions.upsertMold({ id, name: id, purpose, copies: 5, waterVolumeMl, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' })

const material = (id: string, category: 'plaster' | 'plasticizer' | 'defoamer' | 'plasterDye', qty: number) =>
  actions.upsertMaterial({ id, category, name: id, maker: '', unit: 'g', review: '', toBuy: false, initialQty: qty })

const START: Record<string, number> = { 'G-PLASTER': 5000, 'G-PLAST': 100, 'G-DEFOAM': 20, 'G-DYE': 200 }

/** Мастерская с тремя формами (третья — тарелка) и материалами гипсового замеса на складе. */
function base(): DataState {
  let s = initialData
  for (const a of [mold('M-001', 100), mold('M-002', 250), mold('M-003', 150, 'dish')]) s = reducer(s, a)
  for (const a of [material('G-PLASTER', 'plaster', START['G-PLASTER']), material('G-PLAST', 'plasticizer', START['G-PLAST']), material('G-DEFOAM', 'defoamer', START['G-DEFOAM']), material('G-DYE', 'plasterDye', START['G-DYE'])]) s = reducer(s, a)
  return s
}

const stock = (s: DataState, id: string) => stockOf(s.materials[id])
const moves = (s: DataState) => Object.values(s.materials).reduce((n, m) => n + m.movements.length, 0)

describe('updateMix', () => {
  it('обновляет замес и снимки рецепта у изделий, склад не трогает', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-001', 'M-002'])))
    const before = moves(s)
    const stockBefore = Object.keys(START).map((id) => stock(s, id))
    s = reducer(s, actions.updateMix({ id: 'G-0001', patch: { comment: 'перемешала гуще', dye: { ...s.mixes['G-0001'].dye, factG: 80, color: 'графит' } } }))
    expect(s.mixes['G-0001'].comment).toBe('перемешала гуще')
    expect(s.mixes['G-0001'].dye.factG).toBe(80)
    for (const hid of s.mixes['G-0001'].holderIds) {
      expect(s.holders[hid].mix?.comment).toBe('перемешала гуще')
      expect(s.holders[hid].mix?.dye.color).toBe('графит')
    }
    // списания остаются как были: ни новых движений, ни возврата на склад
    expect(moves(s)).toBe(before)
    Object.keys(START).forEach((id, i) => expect(stock(s, id)).toBeCloseTo(stockBefore[i], 1))
  })

  it('перенос даты не меняет дату распалубки', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-002'])))
    const DRIED = '2026-11-23T10:00:00.000Z'
    s = reducer(s, actions.advanceHolders({ ids: ['P-0001'], date: DRIED, params: { step: 'drying' } }))
    s = reducer(s, actions.advanceHolders({ ids: ['P-0001'], date: DRIED, params: { step: 'dried' } }))
    const NEW = '2026-11-18T08:00:00.000Z'
    const before = moves(s)
    s = reducer(s, actions.updateMix({ id: 'G-0001', patch: { date: NEW } }))
    expect(s.mixes['G-0001'].date).toBe(NEW)
    for (const hid of ['P-0001', 'P-0002']) {
      expect(s.holders[hid].dryStart).toBe(hid === 'P-0001' ? DRIED : '')
      expect(s.holders[hid].history[0]).toMatchObject({ stage: 'cast', date: NEW })
    }
    // конец сушки и дальнейшие этапы — уже случившиеся даты, не двигаем
    expect(s.holders['P-0001'].dryEnd).toBe(DRIED)
    expect(s.holders['P-0001'].history[1].date).toBe(DRIED)
    expect(moves(s)).toBe(before)
  })

  it('молчит, когда замеса нет', () => {
    const s0 = reducer(base(), actions.createMix(mixPayload(['M-001'])))
    const s = reducer(s0, actions.updateMix({ id: 'G-9999', patch: { comment: 'не сюда' } }))
    expect(s.mixes['G-0001'].comment).toBe('')
    expect(s.holders['P-0001'].mix?.comment).toBe('')
  })
})

describe('addMixForms', () => {
  it('добавляет изделия без списаний, с копией рецепта и датой замеса', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001'])))
    const before = moves(s)
    s = reducer(s, actions.addMixForms({ id: 'G-0001', moldIds: ['M-002', 'M-003', 'M-NOPE'] }))
    expect(s.counters.P).toBe(3) // неизвестная форма пропущена, но P-0002 и P-0003 заведены
    expect(s.holders['P-0004']).toBeUndefined()
    for (const hid of ['P-0002', 'P-0003']) {
      const h = s.holders[hid]
      expect(h).toMatchObject({ mixId: 'G-0001', stage: 'cast', dryStart: '' })
      expect(h.history).toHaveLength(1)
      expect(h.history[0].consumption).toEqual([])
      expect(h.mix?.dye.color).toBe('терракота')
      expect((h.mix as { id?: string } | undefined)?.id).toBeUndefined()
    }
    expect(s.holders['P-0003'].purpose).toBe('dish')
    expect(s.mixes['G-0001'].moldIds).toEqual(['M-001', 'M-002', 'M-003'])
    expect(s.mixes['G-0001'].holderIds).toEqual(['P-0001', 'P-0002', 'P-0003'])
    expect(moves(s)).toBe(before)
    for (const id of Object.keys(START)) expect(stock(s, id)).toBeCloseTo(stock(base(), id) - (id === 'G-PLASTER' ? 1000 : id === 'G-PLAST' ? 10 : id === 'G-DEFOAM' ? 2 : 50), 1)
  })

  it('молчит, когда замеса нет', () => {
    const s = reducer(base(), actions.addMixForms({ id: 'G-9999', moldIds: ['M-001'] }))
    expect(Object.keys(s.holders)).toEqual([])
    expect(s.counters.P).toBe(0)
  })
})

describe('removeMixForm', () => {
  it('убирает нетронутое изделие и его след в замесе, склад не трогает', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-001', 'M-002'])))
    const before = moves(s)
    s = reducer(s, actions.removeMixForm({ id: 'P-0002' }))
    expect(Object.keys(s.holders)).toEqual(['P-0001', 'P-0003'])
    expect(s.mixes['G-0001'].holderIds).toEqual(['P-0001', 'P-0003'])
    expect(s.mixes['G-0001'].moldIds).toEqual(['M-001', 'M-002'])
    expect(moves(s)).toBe(before)
    for (const m of Object.values(s.materials)) expect(m.movements.some((mv) => mv.kind === 'return')).toBe(false)
  })

  it('не трогает изделие, ушедшее с сушки', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-002'])))
    s = reducer(s, actions.advanceHolders({ ids: ['P-0001'], date: '2026-11-23T10:00:00.000Z', params: { step: 'drying' } }))
    s = reducer(s, actions.removeMixForm({ id: 'P-0001' }))
    expect(s.holders['P-0001']).toBeTruthy()
    expect(s.mixes['G-0001'].holderIds).toEqual(['P-0001', 'P-0002'])
    expect(s.mixes['G-0001'].moldIds).toEqual(['M-001', 'M-002'])
  })

  it('молчит, когда изделия нет', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001'])))
    s = reducer(s, actions.removeMixForm({ id: 'P-9999' }))
    expect(Object.keys(s.holders)).toEqual(['P-0001'])
  })
})

describe('deleteItem убирает след из замеса', () => {
  it('чистит holderIds и moldIds замеса при удалении подсвечника', () => {
    let s = reducer(base(), actions.createMix(mixPayload(['M-001', 'M-002'])))
    s = reducer(s, actions.deleteItem({ kind: 'holder', id: 'P-0001', date: DATE }))
    expect(s.holders['P-0001']).toBeUndefined()
    expect(s.mixes['G-0001'].holderIds).toEqual(['P-0002'])
    expect(s.mixes['G-0001'].moldIds).toEqual(['M-002'])
    // склад не меняется: материалы остаются списанными
    expect(stock(s, 'G-PLASTER')).toBeCloseTo(START['G-PLASTER'] - 1000, 1)
  })
})
