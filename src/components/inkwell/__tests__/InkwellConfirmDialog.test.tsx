import { ChakraProvider } from '@chakra-ui/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { system } from '@shared/theme'
import { describe, expect, it } from 'vitest'
import { InkwellConfirmDialog } from '../InkwellConfirmDialog'

describe('Inkwell destructive confirmation', () => {
  it('puts neutral cancel before a danger confirmation and keeps the warning separate', () => {
    const html = renderToStaticMarkup(
      <ChakraProvider value={system}>
        <InkwellConfirmDialog open heading="Удалить изделие P-0021?"
          description="Материалы на склад не вернутся." confirmLabel="Удалить"
          onCancel={() => {}} onConfirm={() => {}} />
      </ChakraProvider>,
    )
    expect(html).toContain('role="alertdialog"')
    expect(html).toMatch(/class="[^"]*inkwell-confirm__description[^"]*"[^>]*>Материалы на склад не вернутся\./)
    expect(html).toMatch(/data-inkwell-tone="secondary"[^>]*>Отмена<.*data-inkwell-tone="danger"[^>]*>Удалить</s)
  })
})
