import { toIso, toLocal } from '@shared/lib/dates'

export function defectDateIso(day: string, openedAt: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined
  const selected = new Date(day + 'T00:00:00')
  if (!Number.isFinite(selected.getTime()) || toLocal(selected.toISOString()).slice(0, 10) !== day) return undefined
  // Keep the actual time for today's action; historical input only specifies a calendar day.
  return day === openedAt.slice(0, 10) ? toIso(openedAt) : selected.toISOString()
}
