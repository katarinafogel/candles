import { expect, it } from 'vitest'
import reducer, { actions, holderOptions, initialData, dryingProgress } from '../dataSlice'
import type { Holder, HolderStage, PlasterPurpose } from '../../types'

const date = '2026-10-25T20:00:00'
const cast = (purpose: PlasterPurpose, stage: HolderStage = 'dried'): Holder => ({
  id: purpose, moldId: purpose, purpose, stage, dryStart: date, history: [{ stage, date, consumption: [] }],
})
const s = reducer(initialData, actions.upsertMold({
  id: 'holder', name: 'Кит', purpose: 'holder', allowHardware: true,
  copies: 1, waterVolumeMl: 100, waterPct: 25, waxCapacityG: 50, fragrancePct: 7, comment: '',
}))
it('intersects by type, form, stage and history', () => {
  const h = cast('holder'), d = cast('dish'), f = cast('figurine')
  expect(holderOptions(s, [h])).toEqual(['priming', 'varnishingIn', 'painted', 'varnishingOut', 'hardware', 'dampers', 'ready'])
  expect(holderOptions(s, [h, d])).toEqual(['priming', 'painted', 'varnishingOut', 'dampers', 'ready'])
  expect(holderOptions(s, [f])).toEqual(['painted', 'varnishingOut', 'dampers', 'ready'])
  f.history.push({ stage: 'painted', date, consumption: [] })
  expect(holderOptions(s, [h, f])).toEqual(['varnishingOut', 'dampers', 'ready'])
  expect(holderOptions(s, [h, cast('holder', 'cast')])).toEqual([])
})

it('creates a linked candle from a ready figurine and prevents a second candle', () => {
  const figurine = cast('figurine', 'ready')
  const dish = cast('dish', 'ready')
  const before = { ...s, holders: { figurine, dish } }
  const create = (ids: string[]) => actions.advanceHolders({
    ids, date, params: { step: 'used', useKind: 'candle' },
  })

  expect(reducer(before, create(['figurine', 'dish']))).toBe(before)
  const after = reducer(before, create(['figurine']))
  expect(after.holders.figurine).toMatchObject({ stage: 'used', candleId: 'S-0001', useKind: 'candle' })
  expect(after.candles['S-0001']).toMatchObject({ stage: 'pending', holderId: 'figurine' })
  expect(after.materials).toBe(before.materials)
  expect(reducer(after, create(['figurine']))).toBe(after)
})

it.each(['drying', 'primingDrying', 'varnishingInDrying', 'varnishingOutDrying'] as const)(
  'settles %s at its deadline only once and leaves unrelated objects intact', stage => {
    const h = cast('holder', stage)
    const end = new Date(stage === 'drying' ? '2026-10-30T00:00:00' : '2026-10-26T20:00:00').toISOString()
    expect(dryingProgress(h, s.settings)?.end).toBe(end)
    const state = { ...s, holders: { holder: h, dish: cast('dish', 'priming') } }
    const settle = actions.settleDrying({ now: '2026-11-01' })
    const x = reducer(state, settle)
    expect(x.holders.holder.history[1]).toMatchObject({ date: end, auto: true, consumption: [] })
    expect(x.holders.dish).toBe(state.holders.dish)
    expect(reducer(x, settle)).toBe(x)
  })

it('honours explicit end and suspends progress during defects', () => {
  const h = { ...cast('holder', 'drying'), dryEnd: '2026-12-03T00:00:00.000Z' }
  const state = { ...s, holders: { holder: h } }
  expect(reducer(state, actions.settleDrying({ now: '2026-11-01' }))).toBe(state)
  const x = reducer(state, actions.markDefect({ kind: 'holder', ids: ['holder'], date, reason: 'pour', comment: '' }))
  expect(reducer(x, actions.settleDrying({ now: '2027-01-01' }))).toBe(x)
  expect(reducer(x, actions.undoDefect({ kind: 'holder', id: 'holder', date })).holders.holder.stage).toBe('drying')
})
