import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InkwellTextarea } from '../InkwellTextarea'

describe('Inkwell textarea auto-sizing', () => {
  it('keeps its label target and placeholder separate from the sizing text', () => {
    const html = renderToStaticMarkup(
      <InkwellTextarea id="defect-comment" placeholder="Необязательно" value="" onChange={() => {}} />,
    )
    expect(html).toContain('class="inkwell-textarea" data-draft=""')
    expect(html).toContain('<textarea id="defect-comment" placeholder="Необязательно"></textarea>')
  })

  it.each(['', 'Первая строка\nВторая строка\n', '  Отступ и пробелы  '])(
    'uses the complete draft as the sizing input without trimming it (%j)',
    (draft) => {
      const html = renderToStaticMarkup(
        <InkwellTextarea value={draft} onChange={() => {}} aria-label="Комментарий" />,
      )
      expect(html).toContain(`data-draft="${draft}"`)
      expect(html).toContain(`<textarea aria-label="Комментарий">${draft}</textarea>`)
    },
  )
})
