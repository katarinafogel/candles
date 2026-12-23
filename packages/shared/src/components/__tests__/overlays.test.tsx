import { ChakraProvider } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { system } from '../../theme'
import { ConfirmHost, Modal, Sheet, confirmAction } from '../ui'

const render = (element: ReactNode) => renderToStaticMarkup(<ChakraProvider value={system}>{element}</ChakraProvider>)

describe('shared overlay styling hooks', () => {
  it('provides the same theme hook on full dialogs and mobile sheets', () => {
    const modal = render(<Modal open title="Настройки" onClose={() => {}}>Поля</Modal>)
    const sheet = render(<Sheet open title="Меню" onClose={() => {}}>Пункты</Sheet>)
    for (const html of [modal, sheet]) {
      expect(html).toContain('app-overlay__backdrop')
      expect(html).toContain('app-overlay__surface')
      expect(html).toContain('app-overlay__title')
    }
  })

  it('marks destructive confirmation without changing the cancellation action', () => {
    void confirmAction('Удалить изделие?', { danger: true, label: 'Удалить' })
    const html = render(<ConfirmHost />)
    expect(html).toContain('role="alertdialog"')
    expect(html).toContain('app-overlay__surface--confirm')
    expect(html).toMatch(/data-confirm-tone="cancel"[^>]*>Отмена<.*data-confirm-tone="danger"[^>]*>Удалить</s)
  })

  it('uses compact type and hides status icons only in Workshop notifications', () => {
    const styles = readFileSync(new URL('../../../../../src/components/inkwell/workshop-overlays.css', import.meta.url), 'utf8')
    expect(styles).toMatch(/html\[data-workshop\][^{}]*\.app-toast[^{}]*\{[^}]*background:\s*var\(--inkwell-surface\)/)
    expect(styles).toMatch(/html\[data-workshop\] \.app-toast \[data-part="title"\][^{}]*\{[^}]*font: 500 14px\/20px var\(--inkwell-display\)/)
    expect(styles).toMatch(/html\[data-workshop\] \.app-toast \.app-toast__status\s*\{\s*display: none/)
  })
})
