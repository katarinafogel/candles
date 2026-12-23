import { describe, expect, it } from 'vitest'
import { defectDateIso } from '../defectDate'

describe('defect modal date-only field', () => {
  const opened = '2026-12-17T15:41'

  it('preserves the opening time when the calendar day remains unchanged', () => {
    expect(defectDateIso('2026-12-17', opened)).toBe(new Date(opened).toISOString())
  })

  it('stores another selected day at local midnight and rejects invalid dates', () => {
    expect(defectDateIso('2026-12-16', opened)).toBe(new Date('2026-12-16T00:00:00').toISOString())
    expect(defectDateIso('2026-02-31', opened)).toBeUndefined()
    expect(defectDateIso('', opened)).toBeUndefined()
  })
})
