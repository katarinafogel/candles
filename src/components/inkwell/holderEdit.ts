import { toIso, toLocal } from '@shared/lib/dates'
import { formToHolder, type HolderDetails, type HolderForm } from '@workshop-core/lib/itemForms'
import { applicableStages } from '@workshop-core/lib/workflow'
import type { Holder, Material, Unit } from '@workshop-core/types'

const stageDetails = [
  ['priming', 'primer'], ['varnishingIn', 'varnishIn'], ['painted', 'painting'],
  ['varnishingOut', 'varnishOut'], ['hardware', 'hardware'], ['dampers', 'dampers'],
] as const
export type HolderEditStage = typeof stageDetails[number][0]

export function holderEditStages(h: Holder, allowHardware?: boolean) {
  const eligible = applicableStages({ purpose: h.purpose, allowHardware })
  const current = h.defect?.stage ?? h.stage
  const history = [...h.history].reverse()
  return stageDetails.flatMap(([stage, field]) => {
    const event = history.find(e => e.stage === stage && !e.params?.undoDefect)
    const observed = current === stage || current === stage + 'Drying' || !!event || !!h[field]
    return observed || (h.premade && eligible.includes(stage))
      ? [{ stage, skipped: !!event?.skipped }]
      : []
  })
}

export function holderStageConsumption(h: Holder, stage: HolderEditStage) {
  const recorded = [...h.history].reverse().filter(e => !e.skipped && !e.params?.undoDefect)
  const entry = recorded.find(e => (e.stage === stage || e.stage === stage + 'Drying') && e.consumption.length)
  return entry?.consumption ?? []
}

export function holderStageConsumptionFields(
  h: Holder, stage: HolderEditStage, materials: Record<string, Pick<Material, 'unit'> | undefined>,
): { qty: number; unit?: Unit }[] {
  return holderStageConsumption(h, stage).map(({ qty, materialId, decorId }) => ({
    qty,
    unit: (materialId ? materials[materialId]?.unit : undefined) ?? (decorId ? 'pcs' : undefined),
  }))
}

export function holderEditDay(value: string, original: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const parsed = new Date(value + 'T00:00:00')
  if (!Number.isFinite(parsed.getTime()) || toLocal(parsed.toISOString()).slice(0, 10) !== value) return undefined
  if (original && toLocal(original).slice(0, 10) === value) return undefined
  return toIso(value + 'T00:00:00')
}

export function holderEditChanges(
  h: Holder, initial: HolderForm, draft: HolderForm, density: number,
  dates: { dryStart: string; dryEnd: string },
): Partial<Holder> {
  const before = formToHolder(initial, density, h)
  const after = formToHolder(draft, density, h)
  const changed: Partial<Holder> = {}
  for (const key of Object.keys(after) as (keyof HolderDetails)[]) {
    if (key === 'mix' && h.mixId) continue
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) Object.assign(changed, { [key]: after[key] })
  }
  const dryStart = holderEditDay(dates.dryStart, h.dryStart)
  const dryEnd = holderEditDay(dates.dryEnd, h.dryEnd)
  if (dryStart) changed.dryStart = dryStart
  if (dryEnd) changed.dryEnd = dryEnd
  return changed
}
