import { ChakraProvider } from '@chakra-ui/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { system } from '@shared/theme'
import { describe, expect, it } from 'vitest'
import { InkwellDatePicker } from '../InkwellDatePicker'
import { readFileSync } from 'node:fs'

const calendarStyles = readFileSync(new URL('../inkwell-date-picker.css', import.meta.url), 'utf8')
const dialogStyles = readFileSync(new URL('../defect-dialog.css', import.meta.url), 'utf8')

function renderPicker(value: string, open: boolean) {
  return renderToStaticMarkup(
    <ChakraProvider value={system}>
      <InkwellDatePicker label="Дата" value={value} onChange={() => {}} open={open} />
    </ChakraProvider>,
  )
}

describe('Inkwell single date picker', () => {
  it('gives the popover content the layer Zag copies above dialog overlays', () => {
    const popup = Number(calendarStyles.match(/\.inkwell-calendar__content:not\(\[hidden\]\)\s*\{[^}]*z-index:\s*(\d+)/)?.[1])
    const shield = Number(dialogStyles.match(/\.inkwell-defect__menu-scrim[^{}]*\{[^}]*z-index:\s*(\d+)/)?.[1])
    expect(popup).toBeGreaterThan(shield)
  })
  it('shows a date without time in a labelled calendar trigger instead of a browser date input', () => {
    const html = renderPicker('2026-12-23', false)
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*>.*23\.12\.2026/s)
    expect(html).not.toContain('type="date"')
  })

  it('opens on the selected month, starts on Monday, and highlights leap day', () => {
    const html = renderPicker('2028-02-29', true)
    expect(html).toContain('Февраль 2028')
    expect(html).toMatch(/>Пн<.*>Вт<.*>Вс</s)
    expect(html).toMatch(/<button[^>]*data-selected=""[^>]*data-value="2028-02-29"/)
    expect(html).toContain('Сегодня')
  })
})
