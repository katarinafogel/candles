import { describe, expect, it } from 'vitest'
import type { Holder } from '@workshop-core/types'
import { holderFilters } from '../holderFilters'

const item = (id: string, stage: Holder['stage'], moldId: string, mixId?: string): Holder => ({
  id, stage, moldId, mixId, premade: !mixId, purpose: 'holder', dryStart: '', history: [],
})
const items = [
  item('P-01', 'cast', 'A', 'G1'),
  item('P-02', 'ready', 'B', 'G2'),
  item('P-03', 'used', 'B', 'G1'),
  item('P-04', 'defect', 'A', 'G2'),
  item('P-05', 'ready', 'A'),
  item('P-06', 'ready', 'C', 'G1'),
]
const filter = (params: string) => holderFilters(items, new URLSearchParams(params))
const ids = (params: string) => filter(params).list.map((h) => h.id)

describe('holder list URL filters', () => {
  it('defaults to every stage except used and defect, including manually added items', () => {
    expect(ids('')).toEqual(['P-01', 'P-02', 'P-05', 'P-06'])
    expect(ids('stage=used&stage=defect')).toEqual(['P-03', 'P-04'])
  })
  it('unions repeated filters, intersects fields and excludes manual items from mixes', () => {
    expect(ids('stage=cast&stage=ready&mold=A,B&mix=G1&mix=G2')).toEqual(['P-01', 'P-02'])
    expect(ids('stage=ready&mold=A,B&mix=G1&mix=G2&q=p-02')).toEqual(['P-02'])
    expect(ids('stage=used&mix=G2')).toEqual([])
    expect(filter('stage=ready&mold=A').matches.map((h) => h.id)).toEqual(['P-01', 'P-04', 'P-05'])
  })
  it('permits select all only on a nonempty single-stage result', () => {
    expect(filter('q=P-02').canSelectAll).toBe(true)
    expect(filter('stage=ready').canSelectAll).toBe(true)
    expect(filter('stage=cast&stage=ready').canSelectAll).toBe(false)
    expect(filter('q=missing').canSelectAll).toBe(false)
  })
  it('follows a single stage only without batch and search restrictions', () => {
    expect(filter('stage=cast&mold=A').follow).toBe('cast')
    for (const extra of ['&stage=ready', '&mix=G1', '&q=p-01']) expect(filter('stage=cast' + extra).follow).toBe('')
  })
})
