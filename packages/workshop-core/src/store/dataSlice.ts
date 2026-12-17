import { createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit'
import type {
  Candle,
  Consumption,
  Counters,
  DataState,
  DecorBatch,
  DecorUse,
  Defect,
  DefectReason,
  Holder,
  HolderStage,
  Instruction,
  Material,
  Mold,
  Person,
  PlasterMix,
  Pour,
  Review,
  Settings,
  Wick,
  WickScheme,
} from '../types'
import type { HolderDetails, PourDetails } from '../lib/itemForms'
import { applicableStages, canCancelCandle, canMakeCandle, canUndoBurn, canUndoGift, candleTransitionFrom, coatingOf, dryingProgress, holderOptions, interveningStages, varnishTarget } from '../lib/workflow'
export * from '../lib/workflow'
import { isPlaster } from '../lib/labels'

export const SCHEMA_VERSION = 5

export const defaultSettings: Settings = {
  plasterDensity: 1.82,
  plasterWaterPct: 25,
  plasterLossPct: 5,
  plasticizerPct: 1,
  defoamerPct: 0.1,
  plasterDyePct: 5,
  waxLossPct: 0,
  fragrancePct: 7,
  waxDyePct: 0,
  varnishMlPerLayer: 5,
  varnishInLayers: 5,
  varnishOutLayers: 3,
  primerLayers: 2,
  primerMlPerLayer: 0,
  coatingDryDays: 1,
  dryDays: 5,
  cureDays: 14,
  publicUrl: '',
}

export const initialData: DataState = {
  schemaVersion: SCHEMA_VERSION,
  counters: { M: 0, P: 0, S: 0, D: 0, G: 0, W: 0 },
  molds: {},
  materials: {},
  mixes: {},
  holders: {},
  candles: {},
  pours: {},
  decor: {},
  people: {},
  instructions: {
    default: {
      id: 'default',
      title: 'Основная',
      text:
        'Перед первым зажиганием подрежьте фитиль до 5–7 мм.\n' +
        'В первый раз жгите свечу, пока весь верхний слой воска не расплавится (1,5–3 часа).\n' +
        'Не оставляйте горящую свечу без присмотра, держите подальше от сквозняков, детей и животных.\n' +
        'Не жгите больше 4 часов подряд. Если подсвечник сильно греется — потушите и дайте остыть.',
    },
  },
  reviews: {},
  settings: defaultSettings,
}

const pad = (n: number, w: number) => String(n).padStart(w, '0')

export function nextId(s: DataState, prefix: keyof Counters) {
  s.counters[prefix] += 1
  return `${prefix}-${pad(s.counters[prefix], prefix === 'M' ? 3 : 4)}`
}

/** The number the next `nextId` will hand out, without spending it — for a screen that dispatches a create action and needs the id back (to undo what it just made). */
export const peekId = (s: DataState, prefix: keyof Counters) =>
  `${prefix}-${pad(s.counters[prefix] + 1, prefix === 'M' ? 3 : 4)}`

/** Takes a material amount from stock (qty > 0) and returns the consumption record. */
function take(
  s: DataState,
  materialId: string | undefined,
  qty: number,
  date: string,
  eventId: string,
  ref: string,
): Consumption[] {
  if (!materialId || !(qty > 0)) return []
  const m = s.materials[materialId]
  if (!m) return []
  m.movements.push({ id: nanoid(), date, qty: -qty, kind: 'use', eventId, ref })
  return [{ materialId, qty }]
}

function takeDecor(s: DataState, d: DecorUse, date: string, eventId: string, ref: string): Consumption[] {
  if (d.decorId) {
    const b = s.decor[d.decorId]
    if (!b) return []
    b.used += d.qty
    return [{ decorId: d.decorId, qty: d.qty }]
  }
  return take(s, d.materialId, d.qty, date, eventId, ref)
}

/** Puts the consumption of an undone step back on the shelf. */
function giveBack(s: DataState, items: Consumption[], date: string, ref: string) {
  for (const c of items) {
    if (c.materialId && s.materials[c.materialId]) {
      s.materials[c.materialId].movements.push({ id: nanoid(), date, qty: c.qty, kind: 'return', ref })
    } else if (c.decorId && s.decor[c.decorId]) {
      s.decor[c.decorId].used -= c.qty
    }
  }
}

// ---------- payload types ----------

export interface MixPayload {
  date: string
  moldIds: string[] // may repeat when several copies of a mold are cast
  mix: Omit<PlasterMix, 'id' | 'date' | 'moldIds' | 'holderIds'>
}

export interface HolderStepParams {
  step: HolderStage
  materialId?: string
  layers?: number
  count?: number
  description?: string
  paints?: { materialId: string; qty: number }[]
  useKind?: 'gift' | 'candle'
  personId?: string
  name?: string
  instructionId?: string
}

export interface PourPayload {
  pour: Omit<Pour, 'id'>
}

export type CandleStepParams =
  | { step: 'wicked'; wick: Wick; materialId: string }
  | { step: 'curing'; decor: DecorUse[] }
  | { step: 'ready'; readyAt: string; skipCuring?: boolean }
  | { step: 'given'; personId: string; givenAt: string }
  | { step: 'inUse' }
  | { step: 'burned'; reviewComment?: string }

function newCandle(
  s: DataState,
  p: { holderId?: string; moldId?: string; name: string; wick?: Wick; instructionId?: string },
): Candle {
  const id = nextId(s, 'S')
  const c: Candle = {
    id,
    holderId: p.holderId,
    moldId: p.moldId,
    name: p.name,
    wick: p.wick,
    decor: [],
    instructionId: p.instructionId,
    stage: 'pending',
    history: [],
  }
  s.candles[id] = c
  return c
}

function advanceHolder(s: DataState, h: Holder, params: HolderStepParams, date: string, eventId: string, skip: boolean, comment?: string) {
  const { step, materialId } = params
  let consumption: Consumption[] = []
  const stored: Record<string, unknown> = { ...params }
  const current = coatingOf(h.stage)
  const entering = coatingOf(step)
  if (skip) {
    const previous = [...h.history].reverse().find(e => e.stage === h.stage && !e.params?.undoDefect)
    if (previous && !previous.skipped) {
      giveBack(s, previous.consumption, date, h.id)
      previous.skipped = true
    }
    if (current) delete h[current]
    if (h.stage === 'painted') delete h.painting
    if (h.stage === 'hardware' || h.stage === 'dampers') delete h[h.stage]
  }
  for (const stage of interveningStages(s, h, step, skip)) {
    if (stage === h.stage && h.history.some(e => e.stage === stage && e.skipped)) continue
    h.history.push({ stage, date, eventId, skipped: true, consumption: [] })
  }
  if (current && !skip) {
    const layers = Math.max(0, params.layers ?? h.layersDone ?? h[current]?.layers ?? 0)
    const id = materialId ?? h[current]?.materialId
    h[current] = { materialId: id, layers }
    Object.assign(stored, h[current])
    const ml = current === 'primer' ? s.settings.primerMlPerLayer : s.settings.varnishMlPerLayer
    consumption = take(s, id, layers * ml, date, eventId, h.id)
  }
  delete h.layersDone
  if (entering) {
    h[entering] = { materialId, layers: 0 }
    h.layersDone = 0
  } else if (step === 'drying') h.dryStart = date
  else if (step === 'dried') h.dryEnd = date
  else if (step === 'painted') {
    const paints = params.paints ?? []
    h.painting = { done: true, description: params.description ?? '', paintIds: paints.map(p => p.materialId) }
    consumption = paints.flatMap(p => take(s, p.materialId, p.qty, date, eventId, h.id))
  } else if (step === 'hardware' || step === 'dampers') {
    const count = params.count ?? (step === 'hardware' ? 1 : 0)
    h[step] = { count, materialId }
    stored.count = count
    consumption = take(s, materialId, count, date, eventId, h.id)
  } else if (step === 'used') {
    h.usedAt = date
    h.useKind = params.useKind
    if (params.useKind === 'gift') h.personId = params.personId
    else {
      const c = newCandle(s, { holderId: h.id, name: params.name || s.molds[h.moldId]?.name || h.id, instructionId: params.instructionId })
      c.history.push({ stage: 'pending', date, eventId, consumption: [], params: { holderId: h.id }, comment })
      h.candleId = c.id
      stored.candleId = c.id
    }
  }
  h.stage = step
  h.history.push({ stage: step, date, eventId, params: stored, comment, consumption })
}

export const untouchedCast = (h: Holder) => h.stage === 'cast' && h.history.length === 1

/** What each holder of a mix keeps as its copy of the recipe; the id, the date and the lists stay on the mix. */
const recipeOf = ({ id: _id, date: _date, moldIds: _molds, holderIds: _holders, ...recipe }: PlasterMix): Holder['mix'] => recipe

/** Takes a cast's trace out of its mix: its holder id and one mold entry for it. Stock is not touched. */
function detachFromMix(s: DataState, h: Holder | undefined) {
  if (!h?.mixId) return
  const mix = s.mixes[h.mixId]
  if (!mix) return
  mix.holderIds = mix.holderIds.filter((x) => x !== h.id)
  const at = mix.moldIds.indexOf(h.moldId)
  if (at >= 0) mix.moldIds.splice(at, 1)
}

const slice = createSlice({
  name: 'data',
  initialState: initialData,
  reducers: {
    replaceAll: (_s, a: PayloadAction<DataState>) => a.payload,

    updateSettings(s, a: PayloadAction<Partial<Settings>>) {
      Object.assign(s.settings, a.payload)
    },
    markBackup(s, a: PayloadAction<string>) {
      s.settings.lastBackupAt = a.payload
    },

    // ----- molds -----
    upsertMold(s, a: PayloadAction<Omit<Mold, 'id'> & { id?: string }>) {
      const id = a.payload.id ?? nextId(s, 'M')
      s.molds[id] = { ...a.payload, id }
      // Keep the purpose of finished pieces.
      const p = a.payload.purpose
      if (isPlaster(p))
        for (const h of Object.values(s.holders))
          if (h.moldId === id && h.purpose !== p && !['ready', 'used'].includes(h.defect?.stage ?? h.stage))
            h.purpose = p
    },

    // ----- materials -----
    upsertMaterial(s, a: PayloadAction<Omit<Material, 'id' | 'movements'> & { id?: string; initialQty?: number }>) {
      const { initialQty, ...rest } = a.payload
      const id = rest.id ?? nanoid(8)
      const prev = s.materials[id]
      s.materials[id] = { ...prev, ...rest, id, movements: prev?.movements ?? [] }
      if (!prev && initialQty) {
        s.materials[id].movements.push({
          id: nanoid(),
          date: new Date().toISOString(),
          qty: initialQty,
          kind: 'inventory',
          comment: 'начальный остаток',
        })
      }
    },
    purchase(
      s,
      a: PayloadAction<{ materialId: string; date: string; qty: number; price?: number; link?: string; comment?: string }>,
    ) {
      const { materialId, ...p } = a.payload
      s.materials[materialId]?.movements.push({ id: nanoid(), kind: 'purchase', ...p })
    },
    inventory(s, a: PayloadAction<{ materialId: string; date: string; actual: number; comment?: string }>) {
      const m = s.materials[a.payload.materialId]
      if (!m) return
      const cur = m.movements.reduce((x, mv) => x + mv.qty, 0)
      const delta = a.payload.actual - cur
      if (Math.abs(delta) < 1e-9) return
      m.movements.push({
        id: nanoid(),
        date: a.payload.date,
        qty: delta,
        kind: 'inventory',
        comment: a.payload.comment || 'инвентаризация',
      })
    },
    removeMovement(s, a: PayloadAction<{ materialId: string; movementId: string }>) {
      const m = s.materials[a.payload.materialId]
      if (m) m.movements = m.movements.filter((mv) => mv.id !== a.payload.movementId)
    },

    // ----- people, instructions -----
    upsertPerson(s, a: PayloadAction<Omit<Person, 'id'> & { id?: string }>) {
      const id = a.payload.id ?? nanoid(8)
      s.people[id] = { ...a.payload, id }
    },
    deletePerson(s, a: PayloadAction<string>) {
      delete s.people[a.payload]
    },
    upsertInstruction(s, a: PayloadAction<Omit<Instruction, 'id'> & { id?: string }>) {
      const id = a.payload.id ?? nanoid(8)
      s.instructions[id] = { ...a.payload, id }
    },
    deleteInstruction(s, a: PayloadAction<string>) {
      delete s.instructions[a.payload]
    },

    // ----- decor -----
    addDecorBatch(s, a: PayloadAction<Omit<DecorBatch, 'id' | 'used' | 'consumption'>>) {
      const id = nextId(s, 'D')
      const p = a.payload
      const consumption = [
        ...take(s, p.waxMaterialId, p.waxG ?? 0, p.date, id, id),
        ...take(s, p.dyeMaterialId, ((p.waxG ?? 0) * (p.dyePct ?? 0)) / 100, p.date, id, id),
      ]
      s.decor[id] = { ...p, id, used: 0, consumption }
    },
    updateDecorBatch(s, a: PayloadAction<Pick<DecorBatch, 'id' | 'name' | 'qty' | 'comment'>>) {
      const d = s.decor[a.payload.id]
      if (d) Object.assign(d, a.payload)
    },

    // ----- plaster mix → holders -----
    createMix(s, a: PayloadAction<MixPayload>) {
      const { date, moldIds, mix } = a.payload
      const id = nextId(s, 'G')
      const totalVol = moldIds.reduce((x, m) => x + (s.molds[m]?.waterVolumeMl ?? 0), 0) || 1
      const holderIds: string[] = []
      for (const moldId of moldIds) {
        const mold = s.molds[moldId]
        if (!mold) continue
        const share = mold.waterVolumeMl / totalVol
        const hid = nextId(s, 'P')
        const parts = [mix.plaster, mix.plasticizer, mix.defoamer, mix.dye]
        const consumption = parts.flatMap((p) => take(s, p.materialId, p.factG * share, date, id, hid))
        s.holders[hid] = {
          id: hid,
          moldId,
          mixId: id,
          purpose: isPlaster(mold.purpose) ? mold.purpose : 'holder',
          mix,
          dryStart: '',
          stage: 'cast',
          history: [{ stage: 'cast', date, consumption, eventId: id, params: { mixId: id } }],
        }
        holderIds.push(hid)
      }
      s.mixes[id] = { ...mix, id, date, moldIds, holderIds }
    },

    /**
     * Undoes a saved mix: the mortar goes back on the shelf and the holders cast from it
     * disappear — but only those still standing to dry untouched, so a card that already moved
     * on keeps its history and its spent materials. Item numbers stay spent, as after a deletion.
     */
    cancelMix(s, a: PayloadAction<{ id: string; date: string }>) {
      const mix = s.mixes[a.payload.id]
      if (!mix) return
      for (const hid of mix.holderIds) {
        const h = s.holders[hid]
        if (!h || !untouchedCast(h)) continue
        giveBack(s, h.history[h.history.length - 1].consumption, a.payload.date, h.id)
        delete s.holders[hid]
      }
      delete s.mixes[mix.id]
    },

    /**
     * Corrects a saved mix: the journal only, stock movements stay as they were. Holders carry a
     * copy of the recipe, so the snapshot travels with every edit; demolding is dated separately.
     */
    updateMix(s, a: PayloadAction<{ id: string; patch: Partial<Omit<PlasterMix, 'id' | 'moldIds' | 'holderIds'>> }>) {
      const mix = s.mixes[a.payload.id]
      if (!mix) return
      const date = a.payload.patch.date
      Object.assign(mix, a.payload.patch)
      const recipe = recipeOf(mix)
      for (const hid of mix.holderIds) {
        const h = s.holders[hid]
        if (!h) continue
        h.mix = recipe
        if (!date) continue
        for (const e of h.history)
          if (e.stage === 'cast' && (e.params as { mixId?: string } | undefined)?.mixId === mix.id) e.date = date
      }
    },

    /** More casts from a saved mix, the way the wizard's leftovers step does it: the batch is what it is, so nothing is taken from stock and the recipe is only copied. */
    addMixForms(s, a: PayloadAction<{ id: string; moldIds: string[] }>) {
      const mix = s.mixes[a.payload.id]
      if (!mix) return
      const recipe = recipeOf(mix)
      for (const moldId of a.payload.moldIds) {
        const mold = s.molds[moldId]
        if (!mold) continue
        const hid = nextId(s, 'P')
        s.holders[hid] = {
          id: hid,
          moldId,
          mixId: mix.id,
          purpose: isPlaster(mold.purpose) ? mold.purpose : 'holder',
          mix: recipe,
          dryStart: '',
          stage: 'cast',
          history: [{ stage: 'cast', date: mix.date, consumption: [], params: { mixId: mix.id } }],
        }
        mix.moldIds.push(moldId)
        mix.holderIds.push(hid)
      }
    },

    /** Takes an untouched cast out of the mix for good: its share of the mortar stays spent. */
    removeMixForm(s, a: PayloadAction<{ id: string }>) {
      const h = s.holders[a.payload.id]
      if (!h || !untouchedCast(h)) return
      detachFromMix(s, h)
      delete s.holders[h.id]
    },

    advanceHolders(s, a: PayloadAction<{ ids: string[]; date: string; params: HolderStepParams; comment?: string; skip?: boolean }>) {
      const { ids, date, params, comment, skip = false } = a.payload
      const hs = [...new Set(ids)].map(id => s.holders[id])
      if (!holderOptions(s, hs, skip).includes(params.step)) return
      if (params.step === 'used') {
        if (params.useKind === 'gift' ? !params.personId : params.useKind !== 'candle' || !hs.every(h => canMakeCandle(s, h))) return
      }
      if (params.step === 'hardware' && params.materialId) {
        const m = s.materials[params.materialId]
        if (m?.category !== 'decor' || m.unit !== 'pcs') return
      }
      const eventId = nanoid()
      for (const h of hs) advanceHolder(s, h, params, date, eventId, skip, comment)
    },

    settleDrying(s, a: PayloadAction<{ now: string }>) {
      const now = new Date(a.payload.now)
      for (const h of Object.values(s.holders)) {
        const progress = dryingProgress(h, s.settings, now)
        if (progress?.progress !== 1) continue
        h.stage = progress.next
        if (h.stage === 'dried') h.dryEnd = progress.end
        h.history.push({ stage: h.stage, date: progress.end, auto: true, consumption: [] })
      }
    },

    setVarnishLayers(s, a: PayloadAction<{ id: string; done: number; date: string; materialId?: string | null }>) {
      const h = s.holders[a.payload.id]
      const key = h && coatingOf(h.stage)
      if (!key) return
      const { done, materialId } = a.payload
      h.layersDone = Math.max(0, Math.min(varnishTarget(s, key), done))
      h[key] = { materialId: materialId === undefined ? h[key]?.materialId : materialId ?? undefined, layers: h.layersDone }
    },

    undoDefect(s, a: PayloadAction<{ kind: 'holder' | 'candle'; id: string; date: string }>) {
      const { kind, id, date } = a.payload
      const e = kind === 'holder' ? s.holders[id] : s.candles[id]
      if (!e?.defect || e.stage !== 'defect') return
      e.stage = e.defect.stage as HolderStage | Candle['stage']
      delete e.defect
      e.history.push({ stage: e.stage, date, params: { undoDefect: true }, consumption: [] })
    },

    markDefect(
      s,
      a: PayloadAction<{ kind: 'holder' | 'candle'; ids: string[]; reason: DefectReason; comment: string; date: string }>,
    ) {
      const { kind, ids, reason, comment, date } = a.payload
      for (const id of ids) {
        const e = kind === 'holder' ? s.holders[id] : s.candles[id]
        if (!e || e.stage === 'defect' || e.stage === 'used') continue
        const defect: Defect = { stage: e.stage, reason, comment, date }
        e.defect = defect
        e.history.push({ stage: 'defect', date, params: { ...defect }, comment, consumption: [] })
        e.stage = 'defect'
      }
    },

    addReadyHolders(s, a: PayloadAction<{ items: { moldId: string; count: number }[]; date: string; stage?: HolderStage; details: HolderDetails }>) {
      const { items, date, details } = a.payload
      for (const { moldId, count } of items) {
        const mold = s.molds[moldId]
        if (!mold || !isPlaster(mold.purpose)) continue
        for (let i = 0; i < count; i++) {
          const stage = a.payload.stage ?? (mold.purpose === 'holder' ? 'dampers' : 'ready')
          if (!applicableStages(mold).includes(stage)) continue
          const key = coatingOf(stage)
          const id = nextId(s, 'P')
          s.holders[id] = {
            ...details,
            layersDone: key ? details[key]?.layers ?? 0 : undefined,
            id,
            moldId,
            premade: true,
            purpose: mold.purpose,
            dryStart: stage === 'cast' ? '' : date,
            stage,
            history: [{ stage, date, consumption: [], comment: 'добавлен готовым' }],
          }
        }
      }
    },

    /**
     * Candles that are already made, sharing what was entered. One in a holder brings that holder
     * along, as it became a candle. What was entered about the wax makes one pour for the batch.
     */
    addReadyCandles(
      s,
      a: PayloadAction<{
        items: { moldId: string; count: number }[]
        date: string
        name: string
        stage?: Candle['stage']
        scheme?: WickScheme
        lengthCm?: number
        instructionId?: string
        comment?: string
        decor: DecorUse[]
        pour?: PourDetails
        holder: HolderDetails
        given?: { personId?: string; givenAt: string }
      }>,
    ) {
      const { items, date, name, scheme, lengthCm, instructionId, comment, decor, pour, holder, given } = a.payload
      const stage = a.payload.stage ?? (given ? 'given' : 'ready')
      if (stage === 'defect') return
      const poured = stage !== 'pending' && stage !== 'wicked'
      const pourId = pour && poured ? nextId(s, 'W') : undefined
      const candleIds: string[] = []
      for (const { moldId, count } of items) {
        const mold = s.molds[moldId]
        if (!mold || (mold.purpose !== 'holder' && mold.purpose !== 'candle')) continue
        const wick = stage === 'pending' || (!scheme && !lengthCm && stage !== 'wicked') ? undefined : { scheme: scheme ?? mold.defaultWick?.scheme ?? 'double05', lengthCm: lengthCm ?? mold.defaultWick?.lengthCm ?? 0 }
        for (let i = 0; i < count; i++) {
          const holderId = mold.purpose === 'holder' ? nextId(s, 'P') : undefined
          const c = newCandle(s, { holderId, moldId: holderId ? undefined : moldId, name: name || mold.name, wick, instructionId })
          candleIds.push(c.id)
          c.premade = true
          c.comment = comment
          c.decor = decor
          c.pourId = pourId
          c.stage = stage
          if (poured) c.pouredAt = date
          if (stage === 'ready' || stage === 'given') c.readyAt = date
          if (stage === 'given') Object.assign(c, given, { givenAt: given?.givenAt ?? date })
          if (stage === 'inUse') c.firstBurnAt = date
          if (stage === 'burned') c.burnedAt = date
          c.history.push({ stage, date, consumption: [], comment: 'добавлена готовой', params: stage === 'given' ? { ...given } : undefined })
          if (holderId)
            s.holders[holderId] = {
              ...holder,
              id: holderId,
              moldId,
              premade: true,
              purpose: 'holder',
              dryStart: date,
              candleId: c.id,
              stage: 'used',
              useKind: 'candle',
              usedAt: date,
              history: [{ stage: 'used', date, consumption: [], comment: 'добавлен готовым', params: { candleId: c.id } }],
            }
        }
      }
      if (pour && pourId) s.pours[pourId] = { ...pour, id: pourId, date, candleIds }
    },

    /** Corrects the record of a holder. The stage and what was taken from stock stay as they were. */
    editHolder(s, a: PayloadAction<{ id: string; details: Partial<Holder> }>) {
      const h = s.holders[a.payload.id]
      if (!h) return
      const { details } = a.payload
      for (const key of ['comment', 'primer', 'varnishIn', 'varnishOut', 'painting', 'hardware', 'dampers', 'dryStart', 'dryEnd', 'mix'] as const) {
        if (key in details && !(h.mixId && key === 'mix')) Object.assign(h, { [key]: details[key] })
      }
      const key = coatingOf(h.stage)
      if (key && key in details) h.layersDone = h[key]?.layers ?? 0
      if (details.dryStart) {
        const demold = h.history.find(e => e.stage === 'drying' && !e.skipped)
        if (demold) demold.date = details.dryStart
      }
    },

    /** Corrects the record of a candle and its pour, which other candles may share. */
    editCandle(s, a: PayloadAction<{ id: string; details: Partial<Candle>; pour?: PourDetails }>) {
      const { id, details, pour } = a.payload
      const c = s.candles[id]
      if (!c) return
      for (const key of ['name', 'comment', 'instructionId', 'wick', 'decor', 'readyAt', 'pouredAt', 'personId', 'givenAt', 'firstBurnAt', 'burnedAt'] as const) {
        if (key in details) Object.assign(c, { [key]: details[key] })
      }
      if (!pour) return
      if (c.pourId && s.pours[c.pourId]) Object.assign(s.pours[c.pourId], pour)
      else {
        // A ready-made candle that had nothing known about its wax yet.
        const pourId = nextId(s, 'W')
        s.pours[pourId] = { ...pour, id: pourId, date: c.readyAt ?? new Date().toISOString(), candleIds: [id] }
        c.pourId = pourId
      }
    },

    // ----- candles -----
    createMoldedCandle(
      s,
      a: PayloadAction<{ moldId: string; name: string; instructionId?: string; date: string }>,
    ) {
      const { moldId, name, instructionId, date } = a.payload
      if (s.molds[moldId]?.purpose !== 'candle') return
      const c = newCandle(s, { moldId, name, instructionId })
      c.history.push({ stage: 'pending', date, consumption: [] })
    },

    updateCandle(s, a: PayloadAction<Partial<Pick<Candle, 'name' | 'instructionId'>> & { id: string }>) {
      const c = s.candles[a.payload.id]
      if (!c) return
      if (a.payload.name !== undefined) c.name = a.payload.name
      if ('instructionId' in a.payload) c.instructionId = a.payload.instructionId
    },

    createPour(s, a: PayloadAction<PourPayload>) {
      const p = a.payload.pour
      if (!p.candleIds.length || new Set(p.candleIds).size !== p.candleIds.length ||
        p.candleIds.some(id => s.candles[id]?.stage !== 'wicked')) return
      const id = nextId(s, 'W')
      const cap = (cid: string) => {
        const c = s.candles[cid]
        const moldId = c?.holderId ? s.holders[c.holderId]?.moldId : c?.moldId
        return (moldId && s.molds[moldId]?.waxCapacityG) || 0
      }
      const totalCap = p.candleIds.reduce((x, c) => x + cap(c), 0)
      for (const cid of p.candleIds) {
        const c = s.candles[cid]
        if (!c || c.stage !== 'wicked') continue
        const share = totalCap ? cap(cid) / totalCap : 1 / p.candleIds.length
        const consumption = [
          ...p.waxes.flatMap((w, i) => take(s, w.materialId, (p.fact.waxG[i] ?? 0) * share, p.date, id, cid)),
          ...take(s, p.fragrance.materialId, p.fact.fragranceG * share, p.date, id, cid),
          ...take(s, p.dye.materialId, p.fact.dyeG * share, p.date, id, cid),
        ]
        c.pourId = id
        c.pouredAt = p.date
        c.stage = 'decorating'
        c.history.push({ stage: 'decorating', date: p.date, consumption, eventId: id, params: { pourId: id } })
      }
      s.pours[id] = { ...p, id }
    },

    advanceCandles(s, a: PayloadAction<{ ids: string[]; date: string; params: CandleStepParams; comment?: string }>) {
      const { ids, date, params, comment } = a.payload
      const candles = [...new Set(ids)].map(id => s.candles[id])
      if (!candles.length || !Number.isFinite(Date.parse(date)) ||
        candles.some(c => c?.stage !== candleTransitionFrom[params.step])) return
      if (params.step === 'wicked') {
        const m = s.materials[params.materialId]
        if (m?.category !== 'wick' || m.archived || !Number.isFinite(params.wick.lengthCm) || params.wick.lengthCm <= 0) return
      }
      if (params.step === 'curing' && params.decor.some(d =>
        !Number.isFinite(d.qty) || d.qty <= 0 ||
        (d.decorId ? !!d.materialId || !s.decor[d.decorId] :
          !d.materialId || s.materials[d.materialId]?.category !== 'decor' || s.materials[d.materialId].archived))) return
      if (params.step === 'ready' && !Number.isFinite(Date.parse(params.readyAt))) return
      if (params.step === 'given' && (!params.personId || !Number.isFinite(Date.parse(params.givenAt)))) return
      if (params.step === 'burned' && candles.some(c =>
        c.firstBurnAt && Date.parse(date) < Date.parse(c.firstBurnAt))) return
      const eventId = nanoid()
      for (const c of candles) {
        let consumption: Consumption[] = []
        if (params.step === 'wicked') {
          c.wick = params.wick
          consumption = take(s, params.materialId, params.wick.lengthCm * 2, date, eventId, c.id)
        } else if (params.step === 'curing') {
          c.decor = params.decor
          consumption = params.decor.flatMap((d) => takeDecor(s, d, date, eventId, c.id))
        } else if (params.step === 'ready') {
          c.readyAt = params.readyAt
        } else if (params.step === 'given') {
          c.personId = params.personId
          c.givenAt = params.givenAt
        } else if (params.step === 'inUse') {
          c.firstBurnAt = date
        } else if (params.step === 'burned') {
          c.burnedAt = date
          const reviewComment = params.reviewComment?.trim()
          if (reviewComment) {
            const id = nanoid()
            s.reviews[id] = { id, candleId: c.id, date, comment: reviewComment, source: 'manual', read: true }
          }
        }
        c.stage = params.step
        c.history.push({ stage: params.step, date, eventId, params: { ...params }, comment, consumption })
      }
    },

    undoGift(s, a: PayloadAction<{ id: string; date: string }>) {
      const c = s.candles[a.payload.id]
      if (!c || !canUndoGift(c)) return
      c.stage = 'ready'
      delete c.givenAt
      delete c.personId
      delete c.burnedBySelf
      c.history.push({ stage: 'ready', date: a.payload.date, params: { undoGift: true }, consumption: [] })
    },

    undoBurn(s, a: PayloadAction<{ id: string; date: string }>) {
      const c = s.candles[a.payload.id]
      if (!c || !canUndoBurn(c)) return
      c.stage = 'ready'
      delete c.firstBurnAt
      c.history.push({ stage: 'ready', date: a.payload.date, params: { undoBurn: true }, consumption: [] })
    },

    cancelCandle(s, a: PayloadAction<{ id: string; date: string }>) {
      const { id, date } = a.payload
      const c = s.candles[id]
      if (!c || !canCancelCandle(s, c)) return
      const h = c.holderId ? s.holders[c.holderId] : undefined
      if (h && h.candleId !== id) return
      giveBack(s, c.history.flatMap(e => e.consumption), date, id)
      const pour = c.pourId && s.pours[c.pourId]
      if (pour) {
        pour.candleIds = pour.candleIds.filter(cid => cid !== id)
        if (!pour.candleIds.length) delete s.pours[pour.id]
      }
      if (h) {
        delete h.useKind
        delete h.usedAt
        delete h.candleId
        h.stage = 'ready'
        h.history.push({ stage: 'ready', date, params: { cancelCandle: id }, consumption: [] })
      }
      delete s.candles[id]
    },

    /** Permanent data deletion never returns stock. */
    deleteItem(s, a: PayloadAction<{ kind: 'holder' | 'candle'; id: string; date: string }>) {
      const { kind, id } = a.payload
      const c = kind === 'candle' ? s.candles[id] : s.candles[s.holders[id]?.candleId ?? '']
      if (kind === 'holder' && c && (!canCancelCandle(s, c) || c.holderId !== id)) return
      const hid = kind === 'holder' ? id : c?.holderId
      if (hid) {
        detachFromMix(s, s.holders[hid])
        delete s.holders[hid]
      }
      if (!c) return
      delete s.candles[c.id]
      if (c.pourId && s.pours[c.pourId]) s.pours[c.pourId].candleIds = s.pours[c.pourId].candleIds.filter((x) => x !== c.id)
      for (const r of Object.values(s.reviews)) if (r.candleId === c.id) delete s.reviews[r.id]
    },

    // ----- reviews -----
    addReviews(s, a: PayloadAction<Review[]>) {
      for (const r of a.payload) {
        if (s.reviews[r.id]) continue
        s.reviews[r.id] = r
      }
    },
    setReviewRead(s, a: PayloadAction<{ ids: string[]; read: boolean }>) {
      for (const id of a.payload.ids) if (s.reviews[id]) s.reviews[id].read = a.payload.read
    },
    reassignReview(s, a: PayloadAction<{ id: string; candleId: string }>) {
      if (s.reviews[a.payload.id]) s.reviews[a.payload.id].candleId = a.payload.candleId
    },
    deleteReview(s, a: PayloadAction<string>) {
      delete s.reviews[a.payload]
    },
  },
})

export const actions = slice.actions
export default slice.reducer
