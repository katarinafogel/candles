import { describe, expect, it } from 'vitest'
import reducer, { actions, initialData, type MixPayload } from '../../store/dataSlice'
import { mixMatches, sortMixes } from '../selectors'
import type { DataState, MixPart } from '../../types'

const DATE1 = '2026-11-20T10:00:00.000Z'
const DATE2 = '2026-12-01T09:00:00.000Z'

const part = (pct: number, factG: number): MixPart => ({ pct, calcG: factG, factG })

const payload = (date: string, moldIds: string[]): MixPayload => ({
  date,
  moldIds,
  mix: {
    water: part(25, 0),
    plaster: part(75, 1000),
    plasticizer: part(1, 10),
    defoamer: part(0.1, 2),
    dye: { ...part(5, 50), color: 'терракота', form: 'solid' },
    density: 1.82,
    lossPct: 5,
    comment: '',
  },
})

const mold = actions.upsertMold({ id: 'M-001', name: 'Горшок', purpose: 'holder', copies: 5, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' })

/** G-0001 (20.11, изделие P-0001) и G-0002 (01.12, изделия P-0002 и P-0003). */
function twoMixes(): DataState {
  let s = reducer(initialData, mold)
  s = reducer(s, actions.createMix(payload(DATE1, ['M-001'])))
  s = reducer(s, actions.createMix(payload(DATE2, ['M-001', 'M-001'])))
  return s
}

const found = (s: DataState, q: string) => sortMixes(Object.values(s.mixes).filter((m) => mixMatches(s, m, q)), 'new').map((m) => m.id)

describe('mixMatches', () => {
  it('пустой запрос оставляет все', () => {
    expect(found(twoMixes(), '')).toEqual(['G-0002', 'G-0001'])
  })

  it('номер замеса, без регистра и по фрагменту', () => {
    const s = twoMixes()
    expect(found(s, 'g-0001')).toEqual(['G-0001'])
    expect(found(s, 'G-00')).toEqual(['G-0002', 'G-0001'])
  })

  it('номер изделия замеса', () => {
    const s = twoMixes()
    expect(found(s, 'P-0002')).toEqual(['G-0002'])
    expect(found(s, 'P-0001')).toEqual(['G-0001'])
  })

  it('дата как напечатана и по фрагменту', () => {
    const s = twoMixes()
    expect(found(s, '20.11')).toEqual(['G-0001'])
    expect(found(s, '01.12.2026')).toEqual(['G-0002'])
    expect(found(s, '2026')).toEqual(['G-0002', 'G-0001'])
  })

  it('удалённое изделие больше не приводит к замесу', () => {
    const s = reducer(twoMixes(), actions.deleteItem({ kind: 'holder', id: 'P-0002', date: DATE2 }))
    expect(found(s, 'P-0002')).toEqual([])
    // и мёртвая ссылка в holderIds (данные до починки) не матчится
    const stale = structuredClone(s)
    stale.mixes['G-0002'].holderIds.push('P-7777')
    expect(found(stale, 'P-7777')).toEqual([])
  })
})

describe('sortMixes', () => {
  it('от новых к старым и обратно', () => {
    const list = Object.values(twoMixes().mixes)
    expect(sortMixes(list, 'new').map((m) => m.id)).toEqual(['G-0002', 'G-0001'])
    expect(sortMixes(list, 'old').map((m) => m.id)).toEqual(['G-0001', 'G-0002'])
  })
})
