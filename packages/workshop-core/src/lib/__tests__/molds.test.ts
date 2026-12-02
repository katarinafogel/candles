import { describe, expect, it } from 'vitest'
import reducer, { actions, initialData } from '../../store/dataSlice'
import { sortMolds, visibleMolds } from '../selectors'
import type { Mold, MoldPurpose } from '../../types'

const mold = (name: string, rating?: number) =>
  actions.upsertMold({ name, rating, purpose: 'holder', copies: 1, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' })

describe('sortMolds', () => {
  it('puts more stars first, then the most used, then by name', () => {
    let s = initialData
    for (const a of [mold('Вишня'), mold('Абрикос'), mold('Кит', 3), mold('Шкатулка', 5), mold('Книжка', 3)]) s = reducer(s, a)
    // «Книжка» (M-005) was cast twice, «Абрикос» (M-002) once.
    const part = { pct: 0, calcG: 0, factG: 0 }
    const mix = { plaster: part, water: part, plasticizer: part, defoamer: part, dye: part, density: 1.82, comment: '' }
    s = reducer(s, actions.createMix({ date: '2026-10-25T10:00:00.000Z', moldIds: ['M-005', 'M-005', 'M-002'], mix }))
    expect(sortMolds(s, Object.values(s.molds)).map((m) => m.name)).toEqual(['Шкатулка', 'Книжка', 'Кит', 'Абрикос', 'Вишня'])
  })
})

describe('visibleMolds', () => {
  const m = (id: string, name: string, purpose: MoldPurpose = 'holder'): Mold => ({
    id,
    name,
    purpose,
    copies: 1,
    waterVolumeMl: 100,
    waterPct: 25,
    waxCapacityG: 50,
    fragrancePct: 7,
    comment: '',
  })
  const list = [m('M-001', 'Книжка'), m('M-002', 'Шкатулка'), m('M-003', 'Тарелка', 'decor'), m('M-004', 'Кит', 'candle')]
  const names = (xs: Mold[]) => xs.map((x) => x.name)

  it('without a search puts the picked forms first, keeping the incoming order', () => {
    expect(names(visibleMolds(list, { 'M-003': 1, 'M-001': 2 }, 'all', ''))).toEqual(['Книжка', 'Тарелка', 'Шкатулка', 'Кит'])
    expect(names(visibleMolds(list, { 'M-004': 1, 'M-002': 1 }, 'all', ''))).toEqual(['Шкатулка', 'Кит', 'Книжка', 'Тарелка'])
  })

  it('a search shows only the name matches, even picked ones, and the input is untouched', () => {
    const counts = { 'M-001': 1 }
    expect(names(visibleMolds(list, counts, 'all', 'ит'))).toEqual(['Кит'])
    expect(names(list)).toEqual(['Книжка', 'Шкатулка', 'Тарелка', 'Кит'])
    expect(counts).toEqual({ 'M-001': 1 })
  })

  it('a search combines with the type filter and ignores case', () => {
    // 'Ка' is in Книжка, Шкатулка and Тарелка, but not in Кит.
    expect(names(visibleMolds(list, { 'M-002': 1 }, 'candle', 'Ка'))).toEqual([])
    expect(names(visibleMolds(list, {}, 'candle', 'Ит'))).toEqual(['Кит'])
    expect(names(visibleMolds(list, {}, 'holder', 'КА'))).toEqual(['Книжка', 'Шкатулка'])
    expect(visibleMolds(list, {}, 'holder', 'мол')).toEqual([])
  })

  it('the type filter narrows the list even without a search', () => {
    expect(names(visibleMolds(list, {}, 'holder', ''))).toEqual(['Книжка', 'Шкатулка'])
    expect(names(visibleMolds(list, {}, 'decor', ''))).toEqual(['Тарелка'])
    expect(names(visibleMolds(list, {}, 'candle', ''))).toEqual(['Кит'])
    expect(names(visibleMolds(list, {}, 'all', ''))).toEqual(names(list))
  })

  it('a picked form of another type hides from the list but stays in the counts', () => {
    const counts = { 'M-004': 1 }
    expect(names(visibleMolds(list, counts, 'holder', ''))).toEqual(['Книжка', 'Шкатулка'])
    expect(counts).toEqual({ 'M-004': 1 })
    expect(names(visibleMolds(list, { 'M-001': 1 }, 'candle', ''))).toEqual(['Кит'])
  })
})

describe('lowMaterials', () => {
  it('lists only materials marked to buy that ran out or are below threshold', async () => {
    const { lowMaterials } = await import('../selectors')
    let s = initialData
    const add = (id: string, toBuy: boolean, qty: number) =>
      (s = reducer(s, actions.upsertMaterial({ id, category: 'fragrance', name: id, maker: '', unit: 'g', review: '', toBuy, initialQty: qty })))
    add('liked-empty', true, 0)
    add('liked-full', true, 500)
    add('disliked-empty', false, 0)
    expect(lowMaterials(s).map((m) => m.id)).toEqual(['liked-empty'])
  })
})
