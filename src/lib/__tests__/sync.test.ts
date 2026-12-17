import { describe, expect, it, vi } from 'vitest'

vi.mock('@shared/lib/supabase', () => ({ supabase: {} }))
vi.mock('localforage', () => ({ default: { setItem: async () => {}, getItem: async () => null, config: () => {} } }))

const { diff, timestampHolder, migrateQueuedChange } = await import('../sync')
const { default: reducer, actions, initialData, holderOptions } = await import('@workshop-core/store/dataSlice')

describe('sync diff', () => {
  it('upgrades a queued self-burn without replacing its history or references', () => {
    const date = '2026-11-01T10:00:00.000Z'
    const data = { id: 'S-0001', stage: 'given', givenAt: date, burnedBySelf: true,
      holderId: 'P-0001', pourId: 'W-0001', history: [{ stage: 'given', date, consumption: [] }] }
    const change = { op: 'upsert' as const, kind: 'candle' as const, id: data.id, data }
    const migrated = migrateQueuedChange(change)
    expect(migrated.data).toMatchObject({ ...data, stage: 'burned', burnedAt: date })
    expect(migrateQueuedChange(migrated)).toEqual(migrated)
    const deleted = { ...change, deleteDate: date }
    expect(migrateQueuedChange(deleted)).toBe(deleted)
  })
  it('sends only the entities a step touched, in one batch', () => {
    let s = reducer(initialData, actions.upsertMold({ name: 'Книжка', purpose: 'holder', copies: 1, waterVolumeMl: 250, waterPct: 35, waxCapacityG: 90, fragrancePct: 7, comment: '' }))
    s = reducer(s, actions.upsertMaterial({ id: 'g', category: 'plaster', name: 'Гипс', maker: '', unit: 'g', review: '', initialQty: 1000 }))
    const before = s
    const part = (factG: number, materialId?: string) => ({ materialId, pct: 0, calcG: factG, factG })
    s = reducer(s, actions.createMix({ date: '2026-10-25T10:00:00.000Z', moldIds: ['M-001'], mix: { plaster: part(300, 'g'), water: part(160), plasticizer: part(3), defoamer: part(0.3), dye: part(15), density: 1.82, comment: '' } }))
    const ch = diff(before, s).map((c) => `${c.op}:${c.kind}:${c.id}`).sort()
    expect(ch).toEqual(['upsert:holder:P-0001', 'upsert:material:g', 'upsert:meta:counters', 'upsert:mix:G-0001'])
  })
  it('sends deletions', () => {
    const s = reducer(initialData, actions.upsertPerson({ id: 'p1', name: 'Аня', contact: '', notes: '' }))
    const after = reducer(s, actions.deletePerson('p1'))
    expect(diff(s, after)).toEqual([{ op: 'delete', kind: 'person', id: 'p1' }])
  })
  it('keeps a deleted holder, its candle and reviews in the database with a date', () => {
    const date = '2026-11-01T10:00:00.000Z'
    const wick = { scheme: 'double05', lengthCm: 10 } as const
    const part = (factG: number) => ({ pct: 0, calcG: factG, factG })
    let s = reducer(initialData, actions.upsertMold({ name: 'Книжка', purpose: 'holder', copies: 1, waterVolumeMl: 250, waterPct: 35, waxCapacityG: 90, fragrancePct: 7, comment: '' }))
    s = reducer(s, actions.createMix({ date, moldIds: ['M-001'], mix: { plaster: part(300), water: part(160), plasticizer: part(3), defoamer: part(0.3), dye: part(15), density: 1.82, comment: '' } }))
    s = { ...s, holders: { 'P-0001': { ...s.holders['P-0001'], stage: 'ready' } } }
    s = reducer(s, actions.advanceHolders({ ids: ['P-0001'], date, params: { step: 'used', useKind: 'candle', name: 'Свеча' } }))
    s = reducer(s, actions.upsertMaterial({ id: 'w', category: 'wick', name: 'Фитиль', maker: '', unit: 'cm', review: '', initialQty: 100 }))
    s = reducer(s, actions.advanceCandles({ ids: ['S-0001'], date, params: { step: 'wicked', wick, materialId: 'w' } }))
    s = reducer(s, actions.createPour({ pour: { date, candleIds: ['S-0001'], waxes: [], fact: { waxG: [] }, fragrance: {}, dye: {} } as never }))
    s = reducer(s, actions.addReviews([{ id: 'r1', candleId: 'S-0001', date, source: 'manual', read: true }]))
    const after = reducer(s, actions.deleteItem({ kind: 'candle', id: 'S-0001', date }))
    expect(after.holders).toEqual({})
    expect(after.candles).toEqual({})
    expect(after.reviews).toEqual({})
    expect(after.pours['W-0001'].candleIds).toEqual([])
    const removed = diff(s, after, date).filter((c) => c.deleteDate)
    expect(removed.map((c) => `${c.op}:${c.kind}:${c.id}`).sort()).toEqual(['upsert:candle:S-0001', 'upsert:holder:P-0001', 'upsert:review:r1'])
    expect(removed.every((c) => c.deleteDate === date && c.data)).toBe(true)
    // A linked holder cannot bypass the review guard.
    expect(reducer(s, actions.deleteItem({ kind: 'holder', id: 'P-0001', date }))).toBe(s)
  })
  it('adds ready-made items with no stock taken, and their first stage stays', () => {
    const date = '2026-11-01T10:00:00.000Z'
    const mold = (name: string, purpose: 'holder' | 'dish' | 'candle') => actions.upsertMold({ name, purpose, copies: 1, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '', defaultWick: { scheme: 'double05', lengthCm: 12 } })
    let s = reducer(reducer(reducer(initialData, mold('Книжка', 'holder')), mold('Блюдо', 'dish')), mold('Шар', 'candle'))
    s = reducer(s, actions.addReadyHolders({ items: [{ moldId: 'M-001', count: 2 }, { moldId: 'M-002', count: 1 }], date, details: {} }))
    expect(Object.values(s.holders).map((h) => h.stage)).toEqual(['dampers', 'dampers', 'ready'])
    expect(holderOptions(s, [s.holders['P-0001']])).toEqual(['ready'])
    s = reducer(s, actions.addReadyCandles({ items: [{ moldId: 'M-001', count: 1 }, { moldId: 'M-003', count: 1 }], name: '', instructionId: 'default', date, decor: [], holder: {} }))
    expect(s.candles['S-0001']).toMatchObject({ stage: 'ready', readyAt: date, holderId: 'P-0004', name: 'Книжка' })
    expect(s.holders['P-0004']).toMatchObject({ stage: 'used', candleId: 'S-0001' })
    expect(s.candles['S-0002']).toMatchObject({ stage: 'ready', moldId: 'M-003', holderId: undefined })
    const inUse = reducer(s, actions.advanceCandles({ ids: ['S-0001'], date, params: { step: 'inUse' } }))
    expect(reducer(inUse, actions.undoGift({ id: 'S-0001', date }))).toBe(inUse)
  })
  it('hides a cancelled candle without deleting its holder', () => {
    const date = '2026-11-01T10:00:00.000Z'
    const base = reducer(initialData, actions.upsertMold({ name: 'Шар', purpose: 'candle', copies: 1, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '' }))
    const s = reducer(base, actions.createMoldedCandle({ moldId: 'M-001', name: 'Свеча', date }))
    expect(s.candles['S-0001'].stage).toBe('pending')
    const after = reducer(s, actions.cancelCandle({ id: 'S-0001', date }))
    expect(diff(s, after, date)).toEqual([{ op: 'upsert', kind: 'candle', id: 'S-0001', data: s.candles['S-0001'], deleteDate: date }])
  })
  it('preserves the effective time of an overdue transition across offline retries', () => {
    const due = '2026-11-01T00:00:00.000Z'
    const edited = '2026-11-02T12:00:00.000Z'
    const sent = '2026-11-04T10:00:00.000Z'
    const row = { op: 'upsert', kind: 'holder', id: 'P-1', data: {
      id: 'P-1', purpose: 'holder', stage: 'dried', history: [{ stage: 'dried', auto: true, date: due, consumption: [] }],
    } } as const
    const auto = timestampHolder(row, sent, true)
    expect(auto.data).toMatchObject({ modifiedAt: due })
    expect(migrateQueuedChange(auto).data).toMatchObject({ modifiedAt: due })
    const manual = timestampHolder(row, edited)
    expect(manual.data).toMatchObject({ modifiedAt: edited })
    expect(timestampHolder(row, sent, true, manual).data).toMatchObject({ modifiedAt: edited })
  })
  it('normalizes queued holders without changing the meaning of a candle wick', () => {
    const row = { op: 'upsert', kind: 'holder', id: 'P-1', data: {
      id: 'P-1', purpose: 'holder', stage: 'wicked', candleId: 'S-1', history: [{ stage: 'wicked', date: '2026-11-01', consumption: [] }],
    } } as const
    expect(migrateQueuedChange(row).data).toMatchObject({ stage: 'used', candleId: 'S-1' })
    const candle = { ...row, kind: 'candle', id: 'S-1', data: { ...row.data, id: 'S-1', holderId: 'P-1' } } as const
    expect(migrateQueuedChange(candle).data).toMatchObject({ stage: 'wicked', holderId: 'P-1' })
  })
})
