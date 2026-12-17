import type { Candle, CandleStage, DataState, Holder, HolderStage, Mold, Settings, StageEntry } from '../types'
import { candleStageOrder, holderStageOrder, isPlaster } from './labels'

const coatings = {
  primer: ['priming', 'primingDrying', 'primed'],
  varnishIn: ['varnishingIn', 'varnishingInDrying', 'varnishedIn'],
  varnishOut: ['varnishingOut', 'varnishingOutDrying', 'varnishedOut'],
} satisfies Record<string, [HolderStage, HolderStage, HolderStage]>
type Coating = keyof typeof coatings
const applications: Partial<Record<HolderStage, Coating>> = {}
const coatingStages: Partial<Record<HolderStage, Coating>> = {}
const drying: Partial<Record<HolderStage, HolderStage>> = { drying: 'dried' }
for (const key of Object.keys(coatings) as Coating[]) {
  const [apply, dry, done] = coatings[key]
  applications[apply] = key
  drying[dry] = done
  for (const stage of coatings[key]) coatingStages[stage] = key
}
export const coatingOf = (stage: HolderStage) => applications[stage]

export function applicableStages(mold: Pick<Mold, 'purpose' | 'allowHardware'>) {
  return holderStageOrder.filter((stage) => {
    if (!isPlaster(mold.purpose) || stage === 'used' || stage === 'defect') return false
    if (coatingStages[stage] === 'primer') return mold.purpose !== 'figurine'
    if (coatingStages[stage] === 'varnishIn') return mold.purpose === 'holder'
    return stage !== 'hardware' || !!mold.allowHardware
  })
}

export function canSkip(h: Holder) {
  const key = coatingOf(h.stage)
  return key ? !(h.layersDone ?? h[key]?.layers) : ['painted', 'hardware', 'dampers'].includes(h.stage)
}

const free = (s: DataState, h: Holder) =>
  h.stage === 'ready' && !h.useKind && !h.candleId && !Object.values(s.candles).some(c => c.holderId === h.id)

export const canMakeCandle = (s: DataState, h: Holder) =>
  (h.purpose === 'holder' || h.purpose === 'figurine') && free(s, h)
export const canUndoGift = (c: Candle) => c.stage === 'given' && !c.burnedBySelf
export const canUndoBurn = (c: Candle) => c.stage === 'inUse'
const usedCandleStages = new Set<string>(['given', 'inUse', 'burned'])
export const canCancelCandle = (s: DataState, c: Candle) =>
  !usedCandleStages.has(c.stage) && !usedCandleStages.has(c.defect?.stage ?? '') &&
  !c.givenAt && !c.burnedBySelf && !c.firstBurnAt && !c.burnedAt &&
  !Object.values(s.reviews).some(r => r.candleId === c.id)

export const candleTransitionFrom = {
  wicked: 'pending',
  curing: 'decorating',
  ready: 'curing',
  given: 'ready',
  inUse: 'ready',
  burned: 'inUse',
} satisfies Partial<Record<CandleStage, CandleStage>>

export function candleHistoryStage(entry: StageEntry): string {
  if (entry.stage === 'given' && entry.params?.burnedBySelf === true) return 'burned'
  return entry.stage
}

// Old links to «Подарена / сожжена» continue to show both kinds of record.
export const candleStageParam = (stage: CandleStage) => stage === 'given' ? 'gifted' : stage

export function candleStagesFromParams(values: string[]): CandleStage[] {
  const keys = values.flatMap(value => value.split(',')).flatMap(value => {
    if (value === 'given') return ['given', 'burned']
    if (value === 'gifted') return ['given']
    if (value === 'decorated') return ['curing']
    return [value]
  })
  return candleStageOrder.filter(stage => keys.includes(stage))
}

/** Use calendar days from the pour. The operator records when curing is complete. */
export function candleCuringProgress(candle: Candle, settings: Pick<Settings, 'cureDays'>, now: Date) {
  if (candle.stage !== 'curing' || !candle.pouredAt) return
  const from = localDate(candle.pouredAt)
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
  if (!Number.isFinite(from.getTime())) return
  const total = settings.cureDays
  const elapsed = Math.min(total, Math.max(0, day(now) - day(from)))
  return { elapsed, total, remaining: total - elapsed, progress: total ? elapsed / total : 1 }
}

export function interveningStages(s: DataState, h: Holder, to: HolderStage, skip: boolean) {
  const allowed = applicableStages({ purpose: h.purpose, allowHardware: s.molds[h.moldId]?.allowHardware })
  return holderStageOrder.slice(holderStageOrder.indexOf(h.stage) + (skip ? 0 : 1), holderStageOrder.indexOf(to))
    .filter(stage => stage === h.stage || (allowed.includes(stage) && !h.history.some(e => e.stage === stage)))
}

const choices: HolderStage[] = ['priming', 'varnishingIn', 'painted', 'varnishingOut', 'hardware', 'dampers', 'ready']
export function holderOptions(s: DataState, hs: Holder[], skip = false): HolderStage[] {
  const stage = hs[0]?.stage
  if (!stage || hs.some(h => !h || h.stage !== stage || (skip && !canSkip(h)))) return []
  if (stage === 'ready') return hs.every(h => free(s, h)) ? ['used'] : []
  if (stage === 'used' || stage === 'defect') return []
  const at = holderStageOrder.indexOf(stage)
  if (!skip && (stage === 'cast' || drying[stage] || coatingOf(stage))) return [holderStageOrder[at + 1]]
  let options = choices.filter(step => holderStageOrder.indexOf(step) > at)
  for (const h of hs) {
    const allowed = applicableStages({ purpose: h.purpose, allowHardware: s.molds[h.moldId]?.allowHardware })
    options = options.filter(step => allowed.includes(step) && !h.history.some(e => e.stage === step))
  }
  return options
}

export const varnishTarget = (s: Pick<DataState, 'settings'>, key: Coating) =>
  Math.max(1, s.settings[`${key}Layers`])

export function lastVarnish(s: DataState, key: Coating) {
  const available = Object.values(s.materials).filter(m => m.category === key && !m.archived)
  if (available.length === 1) return { materialId: available[0].id, date: '' }
  let best: { date: string; materialId: string } | undefined
  for (const h of Object.values(s.holders)) {
    for (const e of h.history) {
      if (e.skipped || (best && best.date > e.date)) continue
      const stage = e.stage as HolderStage
      const id = e.params?.materialId
      if (coatingStages[stage] === key && typeof id === 'string' && available.some(m => m.id === id)) {
        best = { date: e.date, materialId: id }
      }
    }
  }
  return best
}

const localDate = (s: string) => new Date(s.length === 10 ? s + 'T00:00:00' : s)

export function dryingProgress(h: Holder, settings: Settings, now = new Date()) {
  const next = drying[h.stage]
  if (!next) return
  const plaster = h.stage === 'drying'
  const start = plaster ? h.dryStart : [...h.history].reverse().find(e =>
    e.stage === h.stage && !e.skipped && !e.params?.undoDefect)?.date
  if (!start) return
  const from = localDate(start)
  const due = new Date(from)
  if (plaster) due.setHours(0, 0, 0, 0)
  due.setDate(due.getDate() + (plaster ? settings.dryDays : settings.coatingDryDays))
  const end = plaster && h.dryEnd ? localDate(h.dryEnd) : due
  if (!Number.isFinite(end.getTime()) || !Number.isFinite(from.getTime())) return
  const progress = now >= end ? 1 : Math.max(0, (+now - +from) / Math.max(1, +end - +from))
  return { start, end: end.toISOString(), progress, next }
}
