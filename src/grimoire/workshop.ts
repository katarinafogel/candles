// Legacy links only. Workshop changes close existing tasks without creating new ones.
import { holderStageOrder } from '@workshop-core/lib/labels'
import { holderStageAlias } from '@workshop-core/lib/migrate'
import type { Candle, DataState } from '@workshop-core/types'
import type { Task, WorkshopLink } from '@grimoire-core/grimoire/types'

export type ItemState = 'open' | 'done' | 'defect' | 'gone'

function candleState(c: Candle | undefined, step: string): ItemState {
  if (!c) return 'gone'
  if (c.stage === 'defect') return 'defect'
  // Later stages alone are insufficient for manually added candles without a wick.
  if (step === 'wicked') {
    return c.stage === 'wicked' || c.history.some((e) => e.stage === 'wicked' && !e.skipped) ? 'done' : 'open'
  }
  const active = c.stage
  const ready = active === 'ready' || active === 'given' || active === 'inUse' || active === 'burned'
  switch (step) {
    case 'pending': return 'done'
    case 'pour':
    case 'curing': return c.pouredAt || active === 'decorating' || active === 'curing' || ready ? 'done' : 'open'
    case 'decorated': return c.decor.length || c.history.some(e => e.stage === 'decorated' || Array.isArray(e.params?.decor)) || ready ? 'done' : 'open'
    case 'ready': return ready ? 'done' : 'open'
    case 'given': return active === 'given' || (active === 'burned' && c.burnedBySelf) ? 'done' : 'open'
    case 'inUse': return active === 'inUse' || active === 'burned' ? 'done' : 'open'
    case 'burned': return active === 'burned' ? 'done' : 'open'
    default: return 'open'
  }
}

export function itemState(d: DataState, link: WorkshopLink): ItemState {
  if (link.kind === 'candle') return candleState(d.candles[link.id], link.step)
  const h = d.holders[link.id]
  if (!h) return 'gone'
  if (h.stage === 'defect') return 'defect'
  if (link.step === 'wicked') {
    const candle = h.candleId && d.candles[h.candleId]
    return candle && candle.holderId === h.id ? candleState(candle, 'wicked') : 'open'
  }
  const target = holderStageOrder.indexOf(holderStageAlias(link.step))
  return target >= 0 && holderStageOrder.indexOf(h.stage) >= target ? 'done' : 'open'
}

/**
 * What the grimoire should do with a workshop step so it matches the workshop: tick it, open it
 * again (the step was undone there), or let it go (a defect, a deleted item).
 */
export function syncActions(d: DataState, tasks: Record<string, Task>) {
  const out: { id: string; to: 'done' | 'open' | 'cancelled' }[] = []
  // Before the workshop is loaded every item looks deleted: nothing is let go then.
  const loaded = Object.keys(d.holders).length > 0 || Object.keys(d.candles).length > 0
  for (const t of Object.values(tasks)) {
    if (!t.workshop) continue
    const st = itemState(d, t.workshop)
    const open = t.status !== 'done' && t.status !== 'cancelled'
    if (open && st === 'done') out.push({ id: t.id, to: 'done' })
    else if (open && (st === 'defect' || (st === 'gone' && loaded))) out.push({ id: t.id, to: 'cancelled' })
    else if (t.status === 'done' && st === 'open') out.push({ id: t.id, to: 'open' })
    else if (t.status === 'cancelled' && st === 'open' && t.workshop.lost) out.push({ id: t.id, to: 'open' })
  }
  return out
}
