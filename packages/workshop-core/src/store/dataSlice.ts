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
import { isPlaster } from '../lib/labels'

export const SCHEMA_VERSION = 3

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
  dryDays: 3,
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
  if (!materialId || !qty) return []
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

export type HolderStepParams =
  | { step: 'dried'; dryEnd: string }
  | { step: 'varnishIn'; materialId?: string; layers: number }
  | { step: 'painted'; skip: boolean; description: string; paints: { materialId: string; qty: number }[] }
  | { step: 'varnishOut'; materialId?: string; layers: number }
  | { step: 'dampers'; materialId?: string; count: number }
  | { step: 'done' }
  | {
      step: 'wicked'
      wick: Wick
      materialId?: string
      name: string
      instructionId?: string
    }

export interface PourPayload {
  pour: Omit<Pour, 'id'>
}

export type CandleStepParams =
  | { step: 'decorated'; decor: DecorUse[] }
  | { step: 'ready'; readyAt: string }
  | { step: 'given'; personId?: string; burnedBySelf: boolean; givenAt: string }

const nextHolderStage = (h: Holder): HolderStage | undefined => {
  switch (h.stage) {
    case 'drying':
      return 'dried'
    case 'dried':
      // Only a holder gets varnished inside; a dish or a figurine goes straight to painting.
      return h.purpose === 'holder' ? 'varnishIn' : 'painted'
    case 'varnishIn':
      return 'painted'
    case 'painted':
      return 'varnishOut'
    case 'varnishOut':
      return h.purpose === 'holder' ? 'dampers' : 'done'
    case 'dampers':
      return h.purpose === 'holder' ? 'wicked' : undefined
    default:
      return undefined
  }
}

export { nextHolderStage }

function newCandle(
  s: DataState,
  p: { holderId?: string; moldId?: string; name: string; wick: Wick; instructionId?: string },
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
    stage: 'wicked',
    history: [],
  }
  s.candles[id] = c
  return c
}

function advanceHolder(s: DataState, h: Holder, params: HolderStepParams, date: string, eventId: string, comment?: string) {
  const hid = h.id
  let consumption: Consumption[] = []
  const stored: Record<string, unknown> = {}
  switch (params.step) {
    case 'dried':
      h.dryEnd = params.dryEnd
      break
    case 'varnishIn':
      h.varnishIn = { materialId: params.materialId, layers: params.layers }
      consumption = take(s, params.materialId, params.layers * s.settings.varnishMlPerLayer, date, eventId, hid)
      break
    case 'painted':
      h.painting = {
        done: !params.skip,
        description: params.skip ? '' : params.description,
        paintIds: params.skip ? [] : params.paints.map((p) => p.materialId),
      }
      if (!params.skip) consumption = params.paints.flatMap((p) => take(s, p.materialId, p.qty, date, eventId, hid))
      break
    case 'varnishOut':
      h.varnishOut = { materialId: params.materialId, layers: params.layers }
      consumption = take(s, params.materialId, params.layers * s.settings.varnishMlPerLayer, date, eventId, hid)
      break
    case 'dampers':
      h.dampers = { materialId: params.materialId, count: params.count }
      consumption = take(s, params.materialId, params.count, date, eventId, hid)
      break
    case 'done':
      break
    case 'wicked': {
      const c = newCandle(s, {
        holderId: hid,
        name: params.name,
        wick: params.wick,
        instructionId: params.instructionId,
      })
      c.history.push({
        stage: 'wicked',
        date,
        consumption: take(s, params.materialId, params.wick.lengthCm * 2, date, eventId, c.id),
        params: { wick: params.wick },
      })
      h.candleId = c.id
      stored.candleId = c.id
      break
    }
  }
  h.layersDone = undefined
  h.stage = params.step
  h.history.push({ stage: params.step, date, params: { ...params, ...stored }, comment, consumption })
}

/** How many varnish layers a stage takes. */
export const varnishTarget = (s: Pick<DataState, 'settings'>, step: 'varnishIn' | 'varnishOut') =>
  Math.max(1, (step === 'varnishIn' ? s.settings.varnishInLayers : s.settings.varnishOutLayers) || (step === 'varnishIn' ? 5 : 3))

/** The varnish used most recently at this stage, to reuse when a card's leaves finish the stage. */
export function lastVarnish(s: DataState, step: 'varnishIn' | 'varnishOut') {
  let best: { date: string; materialId?: string } | undefined
  for (const h of Object.values(s.holders))
    for (const e of h.history)
      if (e.stage === step && (!best || e.date > best.date)) {
        const p = e.params as { materialId?: string } | undefined
        best = { date: e.date, materialId: p?.materialId }
      }
  return best
}

/** A cast nobody has touched since it came off the mold — the state a form may still leave the mix in. */
export const untouchedCast = (h: Holder) => h.stage === 'drying' && h.history.length === 1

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
      // A corrected type also applies to casts that have not passed the outer varnish yet.
      const p = a.payload.purpose
      if (isPlaster(p))
        for (const h of Object.values(s.holders))
          if (h.moldId === id && h.purpose !== p && ['drying', 'dried', 'varnishIn', 'painted', 'varnishOut'].includes(h.stage))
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
          dryStart: date,
          stage: 'drying',
          history: [{ stage: 'drying', date, consumption, params: { mixId: id } }],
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
     * copy of the recipe, so the snapshot travels with every edit; a moved mix date takes the
     * drying start with it for all its casts, even those long since past the drying stage.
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
        h.dryStart = date
        for (const e of h.history)
          if (e.stage === 'drying' && (e.params as { mixId?: string } | undefined)?.mixId === mix.id) e.date = date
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
          dryStart: mix.date,
          stage: 'drying',
          history: [{ stage: 'drying', date: mix.date, consumption: [], params: { mixId: mix.id } }],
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

    advanceHolders(s, a: PayloadAction<{ ids: string[]; date: string; params: HolderStepParams; comment?: string }>) {
      const { ids, date, params, comment } = a.payload
      const eventId = nanoid()
      for (const hid of ids) {
        const h = s.holders[hid]
        if (h && nextHolderStage(h) === params.step) advanceHolder(s, h, params, date, eventId, comment)
      }
    },

    /**
     * Marks varnish layers on a card. `materialId: null` means «asked, and no material is spent», a
     * string means «asked, this varnish», and the field left out means a silent tick that keeps the
     * answer the item already has. The leaf that reaches the norm closes the stage with this item's
     * varnish, or, when it never named one, the last varnish of the journal.
     */
    setVarnishLayers(s, a: PayloadAction<{ id: string; done: number; date: string; materialId?: string | null }>) {
      const h = s.holders[a.payload.id]
      const step = h && nextHolderStage(h)
      if (!h || (step !== 'varnishIn' && step !== 'varnishOut')) return
      const target = varnishTarget(s, step)
      h.layersDone = Math.max(0, Math.min(target, a.payload.done))
      const isIn = step === 'varnishIn'
      const prev = isIn ? h.varnishIn : h.varnishOut
      // A silent tick never invents an answer: the record appears only when the varnish was asked about.
      if (a.payload.materialId !== undefined || prev !== undefined) {
        const record = {
          materialId: a.payload.materialId === undefined ? prev?.materialId : a.payload.materialId ?? undefined,
          layers: h.layersDone,
        }
        if (isIn) h.varnishIn = record
        else h.varnishOut = record
      }
      if (h.layersDone < target) return
      advanceHolder(s, h, { step, materialId: (isIn ? h.varnishIn : h.varnishOut)?.materialId ?? lastVarnish(s, step)?.materialId, layers: target }, a.payload.date, nanoid())
    },

    undoHolder(s, a: PayloadAction<{ id: string; date: string }>) {
      const h = s.holders[a.payload.id]
      if (!h || h.history.length < 2) return
      const last = h.history[h.history.length - 1]
      // A poured holder is undone through its candle.
      if (last.stage === 'candle') return
      if (last.stage === 'wicked' && h.candleId) {
        const c = s.candles[h.candleId]
        // Only an unpoured candle can be turned back into a holder.
        if (c && c.stage !== 'wicked') return
        if (c) {
          giveBack(s, c.history.flatMap((e) => e.consumption), a.payload.date, c.id)
          delete s.candles[c.id]
        }
        h.candleId = undefined
      }
      if (last.stage === 'defect') h.defect = undefined
      if (last.stage === 'dried') h.dryEnd = undefined
      // Undoing a varnish stage takes off its last layer only, so the leaves show one short.
      if (last.stage === 'varnishIn' || last.stage === 'varnishOut') {
        const layers = (last.params as { layers?: number } | undefined)?.layers ?? 1
        h.layersDone = Math.max(0, layers - 1)
        if (last.stage === 'varnishIn') h.varnishIn = undefined
        else h.varnishOut = undefined
      }
      giveBack(s, last.consumption, a.payload.date, h.id)
      h.history.pop()
      h.stage = h.history[h.history.length - 1].stage as HolderStage
    },

    markDefect(
      s,
      a: PayloadAction<{ kind: 'holder' | 'candle'; ids: string[]; reason: DefectReason; comment: string; date: string }>,
    ) {
      const { kind, ids, reason, comment, date } = a.payload
      for (const id of ids) {
        const e = kind === 'holder' ? s.holders[id] : s.candles[id]
        if (!e || e.stage === 'defect') continue
        const defect: Defect = { stage: e.stage, reason, comment, date }
        e.defect = defect
        e.history.push({ stage: 'defect', date, params: { ...defect }, comment, consumption: [] })
        e.stage = 'defect'
      }
    },

    /** Holders that are already made wait for a wick; dishes and figurines are done. */
    addReadyHolders(s, a: PayloadAction<{ items: { moldId: string; count: number }[]; date: string; details: HolderDetails }>) {
      const { items, date, details } = a.payload
      for (const { moldId, count } of items) {
        const mold = s.molds[moldId]
        if (!mold || !isPlaster(mold.purpose)) continue
        for (let i = 0; i < count; i++) {
          const id = nextId(s, 'P')
          const stage = mold.purpose === 'holder' ? 'dampers' : 'done'
          s.holders[id] = {
            ...details,
            dampers: mold.purpose === 'holder' ? details.dampers : undefined,
            id,
            moldId,
            premade: true,
            purpose: mold.purpose,
            dryStart: date,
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
        scheme?: WickScheme
        lengthCm?: number
        instructionId?: string
        comment?: string
        decor: DecorUse[]
        pour?: PourDetails
        holder: HolderDetails
        given?: { personId?: string; burnedBySelf: boolean; givenAt: string }
      }>,
    ) {
      const { items, date, name, scheme, lengthCm, instructionId, comment, decor, pour, holder, given } = a.payload
      const pourId = pour ? nextId(s, 'W') : undefined
      const candleIds: string[] = []
      for (const { moldId, count } of items) {
        const mold = s.molds[moldId]
        if (!mold || (mold.purpose !== 'holder' && mold.purpose !== 'candle')) continue
        const wick = { scheme: scheme ?? mold.defaultWick?.scheme ?? 'double05', lengthCm: lengthCm ?? mold.defaultWick?.lengthCm ?? 0 }
        for (let i = 0; i < count; i++) {
          const holderId = mold.purpose === 'holder' ? nextId(s, 'P') : undefined
          const c = newCandle(s, { holderId, moldId: holderId ? undefined : moldId, name: name || mold.name, wick, instructionId })
          candleIds.push(c.id)
          c.premade = true
          c.comment = comment
          c.decor = decor
          c.pourId = pourId
          c.stage = 'ready'
          c.readyAt = date
          c.history.push({ stage: 'ready', date, consumption: [], comment: 'добавлена готовой' })
          if (given) {
            Object.assign(c, given)
            c.stage = 'given'
            c.history.push({ stage: 'given', date: given.givenAt, consumption: [], params: { step: 'given', ...given } })
          }
          if (holderId)
            s.holders[holderId] = {
              ...holder,
              id: holderId,
              moldId,
              premade: true,
              purpose: 'holder',
              dryStart: date,
              candleId: c.id,
              stage: 'candle',
              history: [{ stage: 'candle', date, consumption: [], comment: 'добавлен готовым', params: { candleId: c.id } }],
            }
        }
      }
      if (pour && pourId) s.pours[pourId] = { ...pour, id: pourId, date, candleIds }
    },

    /** Corrects the record of a holder. The stage and what was taken from stock stay as they were. */
    editHolder(s, a: PayloadAction<{ id: string; details: Partial<Holder> }>) {
      const h = s.holders[a.payload.id]
      if (h) Object.assign(h, a.payload.details)
    },

    /** Corrects the record of a candle and its pour, which other candles may share. */
    editCandle(s, a: PayloadAction<{ id: string; details: Partial<Candle>; pour?: PourDetails }>) {
      const { id, details, pour } = a.payload
      const c = s.candles[id]
      if (!c) return
      Object.assign(c, details)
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
      a: PayloadAction<{ moldId: string; name: string; wick: Wick; materialId?: string; instructionId?: string; date: string }>,
    ) {
      const p = a.payload
      const c = newCandle(s, p)
      c.history.push({
        stage: 'wicked',
        date: p.date,
        consumption: take(s, p.materialId, p.wick.lengthCm * 2, p.date, c.id, c.id),
        params: { wick: p.wick },
      })
    },

    updateCandle(s, a: PayloadAction<Partial<Candle> & { id: string }>) {
      const c = s.candles[a.payload.id]
      if (c) Object.assign(c, a.payload)
    },

    createPour(s, a: PayloadAction<PourPayload>) {
      const p = a.payload.pour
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
        c.stage = 'curing'
        c.history.push({ stage: 'curing', date: p.date, consumption, params: { pourId: id } })
        const h = c.holderId ? s.holders[c.holderId] : undefined
        if (h?.stage === 'wicked') {
          h.stage = 'candle'
          h.history.push({ stage: 'candle', date: p.date, consumption: [], params: { candleId: cid, pourId: id } })
        }
      }
      s.pours[id] = { ...p, id }
    },

    advanceCandles(s, a: PayloadAction<{ ids: string[]; date: string; params: CandleStepParams; comment?: string }>) {
      const { ids, date, params, comment } = a.payload
      const eventId = nanoid()
      for (const cid of ids) {
        const c = s.candles[cid]
        if (!c) continue
        let consumption: Consumption[] = []
        if (params.step === 'decorated') {
          if (c.stage !== 'curing') continue
          c.decor = params.decor
          consumption = params.decor.flatMap((d) => takeDecor(s, d, date, eventId, cid))
        } else if (params.step === 'ready') {
          if (c.stage !== 'curing' && c.stage !== 'decorated') continue
          c.readyAt = params.readyAt
        } else if (params.step === 'given') {
          if (c.stage !== 'ready') continue
          c.personId = params.personId
          c.burnedBySelf = params.burnedBySelf
          c.givenAt = params.givenAt
        }
        c.stage = params.step
        c.history.push({ stage: params.step, date, params: { ...params }, comment, consumption })
      }
    },

    undoCandle(s, a: PayloadAction<{ id: string; date: string }>) {
      const c = s.candles[a.payload.id]
      if (!c || !c.history.length) return
      if (c.premade && c.history.length === 1) return
      const last = c.history[c.history.length - 1]
      giveBack(s, last.consumption, a.payload.date, c.id)
      if (c.history.length === 1) {
        // Undoing the wick: a holder candle goes back to its holder, a molded one disappears.
        const h = c.holderId ? s.holders[c.holderId] : undefined
        if (h && h.stage === 'wicked') {
          const he = h.history[h.history.length - 1]
          giveBack(s, he.consumption, a.payload.date, h.id)
          h.history.pop()
          h.stage = h.history[h.history.length - 1].stage as HolderStage
          h.candleId = undefined
        }
        delete s.candles[c.id]
        return
      }
      switch (last.stage) {
        case 'curing':
          if (c.pourId && s.pours[c.pourId]) {
            s.pours[c.pourId].candleIds = s.pours[c.pourId].candleIds.filter((x) => x !== c.id)
            // A pour with every candle taken back did not happen.
            if (!s.pours[c.pourId].candleIds.length) delete s.pours[c.pourId]
          }
          c.pourId = undefined
          c.pouredAt = undefined
          if (c.holderId) {
            const h = s.holders[c.holderId]
            if (h?.stage === 'candle') {
              h.history.pop()
              h.stage = 'wicked'
            }
          }
          break
        case 'decorated':
          c.decor = []
          break
        case 'ready':
          c.readyAt = undefined
          break
        case 'given':
          c.personId = undefined
          c.burnedBySelf = undefined
          c.givenAt = undefined
          break
        case 'defect':
          c.defect = undefined
          break
      }
      c.history.pop()
      c.stage = c.history[c.history.length - 1].stage as Candle['stage']
    },

    /**
     * Deletes an item at any stage. A holder and its candle are one object, so they go together,
     * with the candle's reviews. Materials stay spent: «Назад» is the way to return them.
     * The rows stay in the database with this date (see diff in lib/sync).
     */
    deleteItem(s, a: PayloadAction<{ kind: 'holder' | 'candle'; id: string; date: string }>) {
      const { kind, id } = a.payload
      const c = kind === 'candle' ? s.candles[id] : s.candles[s.holders[id]?.candleId ?? '']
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
