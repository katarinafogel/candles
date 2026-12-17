import { defaultSettings, initialData, SCHEMA_VERSION } from '../store/dataSlice'
import type { Candle, DataState, Holder, HolderStage, Mold } from '../types'
import { isPlaster } from './labels'

/** Brings data of any older schema version forward. Throws for files from a newer app. */
export function migrate(input: Partial<DataState> & { schemaVersion?: number }): DataState {
  const v = input.schemaVersion ?? 1
  if (v > SCHEMA_VERSION) throw new Error('newer-schema')
  const out = {
    ...initialData,
    ...input,
    settings: { ...defaultSettings, ...input.settings },
    schemaVersion: SCHEMA_VERSION,
  } as DataState
  // Server rows carry no version, so every step must be safe to run again on migrated data.
  out.molds = mapValues(out.molds, migrateMold)
  out.holders = mapValues(out.holders, h => migrateHolder(h, out.molds))
  out.candles = mapValues(out.candles, migrateCandle)
  repairLinks(out)
  return out
}

const mapValues = <T>(o: Record<string, T>, f: (x: T) => T) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, f(x)]))

type OldMold = Omit<Mold, 'purpose'> & { purpose: Mold['purpose'] | 'lid'; hasLid?: boolean; status?: 'active' | 'torn' | 'retired' }

/**
 * v2: lids are not cast separately any more and the «torn / retired» status became the archive.
 * A plaster mold without a lid is not a candle holder (a candle would lose its scent there), so it becomes a figurine.
 */
export function migrateMold(old: Mold): Mold {
  const { hasLid, status, ...m } = old as OldMold
  if (hasLid === undefined && status === undefined && m.purpose !== 'lid') return old
  let purpose = m.purpose
  if (purpose === 'lid') purpose = 'figurine'
  // Plaster dishes used to be filed as «decor»; decor is wax now.
  else if ((purpose === 'decor' || purpose === 'holder') && /тарел|миск|блюд|поднос/i.test(m.name)) purpose = 'dish'
  else if (purpose === 'holder' && hasLid === false) purpose = 'figurine'
  return { ...m, purpose, ...(status && status !== 'active' ? { archived: true } : {}) } as Mold
}

type OldHolder = Holder & { isLid?: boolean; pairId?: string }

const aliases: Record<string, HolderStage> = {
  varnishIn: 'varnishedIn', varnishOut: 'varnishedOut', done: 'ready', lidDone: 'ready',
  wicked: 'used', candle: 'used',
}
export const holderStageAlias = (stage: string) => aliases[stage] ?? stage as HolderStage

/** Safe for use on a single outbox row, before any related rows arrive. */
export function migrateHolder(old: Holder, molds: Record<string, Mold> = {}): Holder {
  const { isLid, pairId, ...h } = old as OldHolder
  void pairId
  const purpose = molds[h.moldId]?.purpose
  h.purpose ??= isLid ? 'figurine' : h.history.some(e => e.stage === 'dampers') ? 'holder' :
    purpose && isPlaster(purpose) ? purpose : 'holder'
  const previous = h.defect?.stage ?? h.stage
  let stage = holderStageAlias(previous)
  // Prior to v4 the leaves belonged to the next step. A completed varnish also
  // has a layer count in its recipe, but never an outstanding layersDone.
  if (h.layersDone && (previous === 'painted' || (previous === 'dried' && h.purpose === 'holder'))) {
    const inner = previous === 'dried'
    stage = inner ? 'varnishingIn' : 'varnishingOut'
    const key = inner ? 'varnishIn' : 'varnishOut'
    h[key] = { ...h[key], layers: h.layersDone }
  }
  if (h.defect) h.defect = { ...h.defect, stage }
  else h.stage = stage
  h.history = h.history.map(e => {
    const params = e.params && { ...e.params }
    if (params) {
      for (const key of ['stage', 'step']) {
        if (typeof params[key] === 'string') params[key] = holderStageAlias(params[key])
      }
      if (e.stage === 'defect' && e === h.history[h.history.length - 1] && h.defect) params.stage = h.defect.stage
    }
    return { ...e, stage: holderStageAlias(e.stage), ...(params && { params }), ...(params?.skip === true && { skipped: true }) }
  })
  if (stage === 'used' && !h.useKind) {
    h.useKind = 'candle'
    h.usedAt ??= h.history.find(e => e.stage === 'used')?.date
  }
  return h
}

export function migrateCandle(c: Candle): Candle {
  const stage = c.stage ?? (c.pouredAt ? 'curing' : c.wick ? 'wicked' : 'pending')
  const normalize = (key: string) => {
    if (key === 'decorated') return 'curing'
    if (key === 'given' && c.burnedBySelf && !c.personId) return 'burned'
    return key
  }
  const previous = c.defect?.stage
  const migratedStage = normalize(stage) as Candle['stage']
  const migratedPrevious = previous && normalize(previous)
  return {
    ...c,
    stage: migratedStage,
    ...(c.defect && migratedPrevious && migratedPrevious !== previous && {
      defect: { ...c.defect, stage: migratedPrevious },
    }),
    ...((migratedStage === 'burned' || migratedPrevious === 'burned') && !c.burnedAt && c.givenAt && { burnedAt: c.givenAt }),
  }
}

/** Fill missing reciprocal IDs only for unambiguous pairs. Never manufacture a candle. */
function repairLinks(s: DataState) {
  const byHolder = new Map<string, Candle[]>()
  const byCandle = new Map<string, Holder[]>()
  for (const c of Object.values(s.candles)) {
    if (c.holderId) byHolder.set(c.holderId, [...byHolder.get(c.holderId) ?? [], c])
  }
  for (const h of Object.values(s.holders)) {
    if (h.candleId) byCandle.set(h.candleId, [...byCandle.get(h.candleId) ?? [], h])
  }
  for (const h of Object.values(s.holders)) {
    if (h.useKind === 'gift') continue
    const matches = byHolder.get(h.id) ?? []
    const c = h.candleId ? s.candles[h.candleId] : matches[0]
    if (!c || matches.length > 1 || (matches[0] && matches[0] !== c) || (c.holderId && c.holderId !== h.id)) continue
    const owners = byCandle.get(c.id) ?? []
    if (owners.length > 1 || (owners[0] && owners[0] !== h)) continue
    c.holderId = h.id
    h.candleId = c.id
    h.useKind = 'candle'
    h.usedAt ??= c.history[0]?.date ?? c.pouredAt
    if (h.defect) h.defect.stage = 'used'
    else h.stage = 'used'
  }
}
