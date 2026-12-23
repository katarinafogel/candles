import { defectReasonLabel, holderStageLabel, holderStageOrder } from '@workshop-core/lib/labels'
import { applicableStages } from '@workshop-core/lib/workflow'
import type { DefectReason, Holder, HolderStage, StageEntry } from '@workshop-core/types'

export function holderDetailBack(state: unknown) {
  const back = state && typeof state === 'object' && 'back' in state ? state.back : undefined
  return typeof back === 'string' && /^\/holders(?:\?|$)/.test(back) ? back : '/holders'
}

export function holderTimeline(entries: readonly StageEntry[], stage: HolderStage, showSkipped: boolean) {
  const active = stage !== 'ready' && stage !== 'used' && stage !== 'defect'
  let currentMarked = false
  return entries.map((entry, index) => ({ entry, index })).reverse()
    .filter(({ entry }) => showSkipped || !entry.skipped)
    .map(({ entry, index }) => {
      const current = active && !currentMarked && !entry.skipped && entry.stage === stage
      if (current) currentMarked = true
      const mark: 'skipped' | 'current' | 'done' = entry.skipped ? 'skipped' : current ? 'current' : 'done'
      const premade = entry.stage === 'ready' && entry.comment === 'добавлен готовым'
      const reason = entry.stage === 'defect' && typeof entry.params?.reason === 'string'
        ? defectReasonLabel[entry.params.reason as DefectReason] ?? entry.params.reason
        : undefined
      const label = [
        premade ? 'Добавлен готовым' : holderStageLabel[entry.stage as HolderStage] ?? entry.stage,
        reason,
        entry.auto && 'автоматически',
        entry.params?.undoDefect === true && 'брак отменён',
      ].filter(Boolean).join(' · ')
      return { entry, index, mark, label, comment: premade ? undefined : entry.comment }
    })
}


/** Potential manufacturing stages, not entries in the actual history. */
export function holderUpcomingStages(holder: Pick<Holder, 'purpose' | 'stage' | 'history'>, allowHardware?: boolean) {
  const at = holderStageOrder.indexOf(holder.stage)
  if (at < 0 || at >= holderStageOrder.indexOf('ready')) return []
  const allowed = new Set(applicableStages({ purpose: holder.purpose, allowHardware }))
  const recorded = new Set(holder.history.map(entry => entry.stage))
  return holderStageOrder.slice(at + 1).filter(stage => allowed.has(stage) && !recorded.has(stage))
}
