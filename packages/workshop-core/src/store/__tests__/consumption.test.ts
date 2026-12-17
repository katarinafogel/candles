import { expect, it } from 'vitest'
import reducer, { actions, initialData, type HolderStepParams } from '../dataSlice'
import { stockOf, thresholdOf } from '../../lib/calc'
import { fallbackUse } from '../../lib/selectors'
import { categoryUnit } from '../../lib/labels'
import type { DataState, MaterialCategory } from '../../types'

const date = '2026-12-10T15:00:00.000Z'
const id = 'P-0001'
const candle = 'S-0001'
const other = 'S-0002'
function setup() {
  let s = initialData
  for (const purpose of ['holder', 'candle'] as const)
    s = reducer(s, actions.upsertMold({
      purpose, name: purpose, allowHardware: true, copies: 1, waterVolumeMl: 90,
      waterPct: 25, waxCapacityG: purpose === 'holder' ? 100 : 200, fragrancePct: 0, comment: '',
    }))
  for (const category of ['wick', 'wax', 'decor', 'paint', 'cork', 'primer'] as MaterialCategory[])
    s = reducer(s, actions.upsertMaterial({
      id: category, category, unit: categoryUnit[category], name: category, maker: '', review: '', initialQty: 100,
    }))
  return reducer(s, actions.addReadyHolders({
    date, items: [{ moldId: 'M-001', count: 1 }], stage: 'dried', details: {},
  }))
}
const move = (s: DataState, params: HolderStepParams, skip = false) =>
  reducer(s, actions.advanceHolders({ ids: [id], date, params, skip }))

it('returns actual paint, hardware and dampers once each, independent of edited details', () => {
  let s = move(setup(), { step: 'painted', paints: [{ materialId: 'paint', qty: 4 }] })
  expect(stockOf(s.materials.paint)).toBe(96)
  s = move(s, { step: 'hardware', materialId: 'decor' }, true)
  expect(stockOf(s.materials.decor)).toBe(99)
  s = reducer(s, actions.editHolder({ id, details: { hardware: { count: 20 } } }))
  s = move(s, { step: 'dampers', count: 3, materialId: 'cork' }, true)
  expect(stockOf(s.materials.cork)).toBe(97)
  s = move(s, { step: 'ready' }, true)
  expect(move(s, { step: 'ready' }, true)).toBe(s)
  for (const key of ['paint', 'decor', 'cork']) {
    expect(stockOf(s.materials[key])).toBe(100)
    expect(s.materials[key].movements.filter(m => m.kind === 'return')).toHaveLength(1)
  }
  expect(move(s, { step: 'used', useKind: 'gift', personId: 'p' }).holders[id])
    .toMatchObject({ stage: 'used', personId: 'p', usedAt: date })
})

it('uses primer fallback only after measurement and respects override', () => {
  const s = setup()
  const p = s.materials.primer
  expect(fallbackUse(s, p)).toBeUndefined()
  const d = reducer(s, actions.updateSettings({ primerMlPerLayer: 3 }))
  expect(thresholdOf(p, fallbackUse(d, p))).toBe(18)
  expect(thresholdOf({ ...p, thresholdOverride: 1 }, fallbackUse(d, p))).toBe(1)
  const x = move(move(s, { step: 'priming', materialId: 'primer' }), { step: 'primingDrying', layers: 2 })
  expect(x.materials).toBe(s.materials)
})

function createPair() {
  const ready = move(move(setup(), { step: 'dampers', count: 3, materialId: 'cork' }), { step: 'ready' })
  const used = move(ready, { step: 'used', useKind: 'candle' })
  expect(move(used, { step: 'used', useKind: 'candle' })).toBe(used)
  return reducer(used, actions.createMoldedCandle({ moldId: 'M-002', name: 'test', date }))
}
const cancel = actions.cancelCandle({ id: candle, date })
it('wick, pour share and decor return exactly once while holder finishing and the other candle remain', () => {
  let s = createPair()
  const ids = [candle, other]
  const pour = actions.createPour({ pour: {
    date, candleIds: ids, waxes: [{ materialId: 'wax', share: 100 }], lossPct: 0,
    fragrance: { pct: 0 }, dye: { pct: 0 }, comment: '',
    calc: { totalG: 300, waxG: 300, fragranceG: 0, dyeG: 0 },
    fact: { waxG: [300], fragranceG: 0, dyeG: 0 },
  } })
  for (const cid of ids) {
    expect(s.candles[cid].wick).toBeUndefined()
    expect(s.candles[cid].stage).toBe('pending')
  }
  expect(reducer(s, pour)).toBe(s)
  const wick = actions.advanceCandles({ ids, date, params: {
    step: 'wicked', materialId: 'wick', wick: { scheme: 'double05', lengthCm: 6 },
  } })
  s = reducer(s, wick)
  expect(reducer(s, wick)).toBe(s)
  expect(stockOf(s.materials.wick)).toBe(76)
  s = reducer(s, pour)
  expect(s.candles[candle].stage).toBe('decorating')
  const decorate = actions.advanceCandles({ ids: [candle, candle, other], date, params: {
    step: 'curing', decor: [{ materialId: 'decor', qty: 2, dyed: false }],
  } })
  s = reducer(s, decorate)
  expect(s.candles[candle].stage).toBe('curing')
  expect(reducer(s, decorate)).toBe(s)
  expect(s.holders[id].stage).toBe('used')
  const x = reducer(s, cancel)
  expect(reducer(x, cancel)).toBe(x)
  expect(x.holders[id].stage).toBe('ready')
  expect(x.holders[id].candleId).toBeUndefined()
  expect(x.candles[candle]).toBeUndefined()
  expect(x.candles[other]).toBe(s.candles[other])
  expect(x.pours['W-0001'].candleIds).toEqual([other])
  expect(['wax', 'wick', 'decor', 'cork'].map(k => stockOf(x.materials[k]))).toEqual([-100, 88, 98, 97])
  expect(reducer(x, actions.cancelCandle({ id: other, date })).pours).toEqual({})
})

it('respects gift, self-burn and review guards, un-gifting leaves reviews and holder in place', () => {
  const s = reducer(setup(), actions.addReadyCandles({
    date, items: [{ moldId: 'M-001', count: 1 }], name: '', decor: [], holder: {},
  }))
  const give = actions.advanceCandles({ ids: [candle], date, params: { step: 'given', personId: 'p', givenAt: date } })
  const undo = actions.undoGift({ id: candle, date })
  const inUse = reducer(s, actions.advanceCandles({ ids: [candle], date, params: { step: 'inUse' } }))
  expect(inUse.candles[candle]).toMatchObject({ stage: 'inUse', firstBurnAt: date })
  expect(reducer(inUse, give)).toBe(inUse)
  expect(reducer(inUse, cancel)).toBe(inUse)
  const abort = actions.undoBurn({ id: candle, date })
  expect(reducer(inUse, abort).candles[candle].firstBurnAt).toBeUndefined()
  expect(reducer(inUse, abort).candles[candle].stage).toBe('ready')
  const finish = actions.advanceCandles({ ids: [candle], date, params: { step: 'burned', reviewComment: 'Ровное пламя' } })
  const burned = reducer(inUse, finish)
  expect(burned.candles[candle]).toMatchObject({ stage: 'burned', burnedAt: date, firstBurnAt: date })
  expect(Object.values(burned.reviews)).toMatchObject([{ candleId: candle, comment: 'Ровное пламя', source: 'manual' }])
  expect(burned.holders).toBe(s.holders)
  expect(burned.materials).toBe(s.materials)
  expect(reducer(burned, finish)).toBe(burned)
  expect(reducer(burned, abort)).toBe(burned)
  expect(reducer(burned, undo)).toBe(burned)
  expect(reducer(burned, cancel)).toBe(burned)
  const given = reducer(s, give)
  expect(reducer(given, cancel)).toBe(given)
  const reviewed = reducer(given, actions.addReviews([{ id: 'r', date, source: 'manual', candleId: candle, read: true }]))
  const x = reducer(reviewed, undo)
  expect(x.candles[candle].stage).toBe('ready')
  expect(x.candles[candle].givenAt).toBeUndefined()
  expect(x.candles[candle].personId).toBeUndefined()
  expect(x.reviews).toBe(reviewed.reviews)
  expect(x.holders).toBe(reviewed.holders)
  expect(x.materials).toBe(reviewed.materials)
  expect(reducer(x, cancel)).toBe(x)
})

it('skips decoration and curing without charging or advancing a mixed-stage batch', () => {
  const s = createPair()
  const waiting = { ...s.candles[candle], stage: 'decorating' as const, pouredAt: date }
  const before = { ...s, candles: { ...s.candles, [candle]: waiting } }
  const skip = actions.advanceCandles({ ids: [candle], date, params: { step: 'curing', decor: [] } })
  expect(reducer(before, actions.advanceCandles({ ...skip.payload, ids: [candle, other] }))).toBe(before)
  const curing = reducer(before, skip)
  const ready = reducer(curing, actions.advanceCandles({ ids: [candle], date, params: { step: 'ready', readyAt: date, skipCuring: true } }))
  expect(ready.candles[candle].history.slice(-2)).toMatchObject([
    { stage: 'curing', consumption: [], params: { decor: [] } },
    { stage: 'ready', consumption: [], params: { skipCuring: true } },
  ])
  expect(ready.materials).toBe(before.materials)
  expect(ready.holders).toBe(before.holders)
})
