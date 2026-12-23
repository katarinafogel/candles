import { ChakraProvider } from '@chakra-ui/react'
import { system } from '@shared/theme'
import { initialData } from '@workshop-core/store/dataSlice'
import type { Holder } from '@workshop-core/types'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import { expect, it, vi } from 'vitest'
import Holders from '../../../pages/Holders'

const start = new Date(2026, 0, 15, 8).toISOString()
const drying: Holder = {
  id: 'P-0001', moldId: 'M-0001', purpose: 'holder', dryStart: start,
  stage: 'varnishingOutDrying', history: [{ stage: 'varnishingOutDrying', date: start, consumption: [] }],
}
const layering: Holder = {
  ...drying, id: 'P-0002', stage: 'varnishingIn', layersDone: 2, history: [],
}
vi.mock('../../../store', () => ({
  useAppDispatch: () => vi.fn(),
  useData: () => ({
    ...initialData,
    settings: { ...initialData.settings, coatingDryDays: 1, varnishInLayers: 5 },
    holders: { [drying.id]: drying, [layering.id]: layering },
  }),
}))
vi.mock('../../HolderControls', () => ({
  useDryingClock: () => new Date(2026, 0, 15, 14),
  HolderControls: () => null,
}))

it('shows elapsed drying time and layer counts in the badges, without a separate progress block', () => {
  const html = renderToStaticMarkup(
    <ChakraProvider value={system}><StaticRouter location="/holders"><Holders /></StaticRouter></ChakraProvider>,
  )
  expect(html).toContain('class="inkwell-ticket__badge">Сохнет лак снаружи · 6/24 ч</div>')
  expect(html).toContain('class="inkwell-ticket__badge">Лак внутри · 2/5 слоёв</div>')
  expect(html).not.toContain('inkwell-ticket__progress')
  expect(html).not.toContain('До готовности:')
})
