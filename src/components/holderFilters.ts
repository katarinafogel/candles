import type { Holder } from '@workshop-core/types'

/** Repeated values in the URL, with support for comma-separated bookmarks. */
export function holderFilters(items: Holder[], search: URLSearchParams) {
  const values = (name: string) => [...new Set(search.getAll(name).flatMap((v) => v.split(',')).filter(Boolean))]
  const stages = values('stage')
  const molds = values('mold')
  const mixes = values('mix')
  const query = search.get('q') ?? ''
  const q = query.trim().toLowerCase()
  const matches = items.filter((h) =>
    (!molds.length || molds.includes(h.moldId)) &&
    (!mixes.length || (!h.premade && !!h.mixId && mixes.includes(h.mixId))) &&
    (!q || h.id.toLowerCase().includes(q)))
  const list = matches.filter((h) => stages.length ? stages.includes(h.stage) : h.stage !== 'used' && h.stage !== 'defect')
  const follow = stages.length === 1 && !mixes.length && !q ? stages[0] : ''
  const canSelectAll = list.length > 0
  const emptyState: 'no-items' | 'no-results' | null = list.length ? null : items.length ? 'no-results' : 'no-items'
  return { matches, list, stages, molds, mixes, query, follow, canSelectAll, emptyState }
}
