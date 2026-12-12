import { describe, expect, it } from 'vitest'
import { migrate } from '../migrate'
import type { DataState } from '../../types'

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
      expect(d.schemaVersion).toBe(4)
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
