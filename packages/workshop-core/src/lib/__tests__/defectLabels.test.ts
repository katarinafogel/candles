import { expect, it } from 'vitest'
import { candleDefectReasons, defectReasonLabel, holderDefectReasons } from '../labels'

it('starts each defect reason with a capital letter in both menus', () => {
  for (const reason of new Set([...holderDefectReasons, ...candleDefectReasons])) {
    expect(defectReasonLabel[reason]).toMatch(/^\p{Lu}/u)
  }
})
