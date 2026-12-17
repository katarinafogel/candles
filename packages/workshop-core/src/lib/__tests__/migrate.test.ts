import { describe, expect, it } from 'vitest'
import { migrate, migrateCandle } from '../migrate'
import type { Candle, DataState } from '../../types'
import { candleCuringProgress, candleStageParam, candleStagesFromParams } from '../workflow'

const base = { copies: 1, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' }

describe('v2 migration', () => {
  it('turns lids, lidless holders and torn molds into the new types and the archive', () => {
    const old = {
      molds: {
        a: { ...base, id: 'a', name: 'Шкатулка', purpose: 'holder', hasLid: true, status: 'active' },
        b: { ...base, id: 'b', name: 'Ваза', purpose: 'holder', hasLid: false, status: 'active' },
        c: { ...base, id: 'c', name: 'Крышка', purpose: 'lid', hasLid: false, status: 'torn' },
        d: { ...base, id: 'd', name: 'Тыква', purpose: 'candle', hasLid: false, status: 'retired' },
      },
      holders: {
        p: { id: 'p', moldId: 'c', isLid: true, pairId: 'q', stage: 'lidDone', history: [{ stage: 'drying' }, { stage: 'lidDone' }] },
        q: { id: 'q', moldId: 'a', isLid: false, pairId: 'p', stage: 'drying', history: [{ stage: 'drying' }] },
      },
    } as unknown as Partial<DataState>
    const d = migrate(old)
    expect(d.molds.a).toEqual({ ...base, id: 'a', name: 'Шкатулка', purpose: 'holder' })
    expect(d.molds.b.purpose).toBe('figurine')
    expect(d.molds.c).toMatchObject({ purpose: 'figurine', archived: true })
    expect(d.molds.d).toMatchObject({ purpose: 'candle', archived: true })
    expect(d.holders.p).toMatchObject({ purpose: 'figurine', stage: 'ready' })
    expect(d.holders.p.history.map((e) => e.stage)).toEqual(['drying', 'ready'])
    expect(d.holders.q).toMatchObject({ purpose: 'holder' })
    expect('pairId' in d.holders.q).toBe(false)
    // Server rows carry no version, so migrating twice must change nothing.
    expect(migrate({ ...d, schemaVersion: 1 })).toEqual(d)
  })
})

describe('v4 migration', () => {
  const date = '2026-11-20'
  const legacy = (stage: string, extra = {}) => ({
    id: 'p', moldId: 'm', purpose: 'holder', stage, dryStart: date,
    history: [{ stage, date, consumption: [{ materialId: 'lac', qty: 2 }] }], ...extra,
  })
  const load = (holder: unknown, candles = {}) =>
    migrate({ holders: { p: holder }, candles, settings: { dryDays: 9 } } as unknown as Partial<DataState>)

  it.each([['done', 'ready'], ['varnishIn', 'varnishedIn'], ['varnishOut', 'varnishedOut'], ['dried', 'dried']])(
    'keeps dates, stock records and preferences for %s', (from, to) => {
      const d = load(legacy(from))
      expect(d.schemaVersion).toBe(5)
      expect(d.settings.dryDays).toBe(9)
      expect(d.holders.p).toMatchObject({ stage: to, history: [{ stage: to, date, consumption: [{ qty: 2 }] }] })
      expect(migrate(d)).toEqual(d)
    })

  it('restores unfinished layers and previous stage under a defect', () => {
    const d = load(legacy('defect', { defect: { stage: 'painted' }, layersDone: 2, varnishOut: { materialId: 'm' } }))
    expect(d.holders.p).toMatchObject({ stage: 'defect', defect: { stage: 'varnishingOut' }, varnishOut: { materialId: 'm', layers: 2 } })
    expect(load(legacy('dried', { layersDone: 3 })).holders.p.stage).toBe('varnishingIn')
    expect(migrate({ ...d, schemaVersion: undefined })).toEqual(d)
  })

  it('retains candle status and repairs a single reverse link without making a duplicate', () => {
    const c = { id: 'c', holderId: 'p', stage: 'wicked', history: [{ stage: 'wicked', date }] }
    const d = load(legacy('wicked'), { c })
    expect(d.holders.p).toMatchObject({ stage: 'used', candleId: 'c', usedAt: date })
    expect(d.candles).toEqual({ c })
    expect(migrate(d)).toEqual(d)
    expect(load(legacy('candle', { candleId: 'c' }), { c: { ...c, stage: 'given' } }).candles.c.stage).toBe('given')
    expect(load(legacy('wicked')).candles).toEqual({})
  })
})

describe('v5 candle migration', () => {
  const date = '2026-12-01T10:00:00.000Z'
  const history = [{ stage: 'decorated', date, eventId: 'operation', comment: 'Декор', consumption: [{ materialId: 'm', qty: 2 }] }]
  const legacy = { id: 'c', name: 'Свеча', holderId: 'p', pourId: 'w', stage: 'decorated', decor: [{ materialId: 'm', qty: 2, dyed: false }], history }

  it('keeps the previous decor event, ledger and reciprocal holder link', () => {
    const input = {
      schemaVersion: 4,
      candles: { c: legacy },
      holders: { p: { id: 'p', stage: 'used', candleId: 'c', purpose: 'holder', useKind: 'candle', history: [] } },
      pours: { w: { id: 'w', candleIds: ['c'] } },
      materials: { m: { id: 'm', movements: [{ eventId: 'operation', qty: -2 }] } },
      reviews: { r: { id: 'r', candleId: 'c', comment: 'Отзыв' } },
    } as unknown as Partial<DataState>
    const d = migrate(input)
    expect(d.candles.c).toMatchObject({ ...legacy, stage: 'curing' })
    expect(d.candles.c.history).toBe(history)
    expect(d.holders.p.candleId).toBe('c')
    expect(d.pours).toBe(input.pours)
    expect(d.materials).toBe(input.materials)
    expect(d.reviews).toBe(input.reviews)
    expect(migrate({ ...d, schemaVersion: undefined })).toEqual(d)
  })

  it('separates recorded self-burns from gifts and preserves the previous stage under a defect', () => {
    const self: Candle = { ...legacy, stage: 'given', burnedBySelf: true, givenAt: date }
    const burned = migrateCandle(self)
    expect(burned).toMatchObject({ stage: 'burned', burnedAt: date, givenAt: date })
    expect(burned.firstBurnAt).toBeUndefined()
    expect(migrateCandle({ ...self, personId: 'recipient' }).stage).toBe('given')
    expect(migrateCandle({ ...self, stage: 'defect', defect: { stage: 'given', date, reason: 'crack', comment: '' } }))
      .toMatchObject({ stage: 'defect', burnedAt: date, defect: { stage: 'burned' } })
    expect(migrateCandle(burned)).toEqual(burned)
  })

  it('preserves legacy candle links and calculates curing from the pour date', () => {
    expect(candleStagesFromParams(['given'])).toEqual(['given', 'burned'])
    expect(candleStagesFromParams([candleStageParam('given'), 'decorated'])).toEqual(['curing', 'given'])
    const candle = migrateCandle({ ...legacy, stage: 'curing', pouredAt: '2026-12-01' })
    expect(candleCuringProgress(candle, { cureDays: 14 }, new Date(2026, 11, 8, 12)))
      .toEqual({ elapsed: 7, total: 14, remaining: 7, progress: 0.5 })
  })
})
