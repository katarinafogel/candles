import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HolderCommentTextarea } from '../HolderCommentTextarea'

describe('holder comment auto-sizing', () => {
  it.each(['', 'Первая строка\nВторая строка\n', '  Отступ и пробелы  '])(
    'uses the complete draft as the sizing input without trimming it (%j)',
    (draft) => {
      const html = renderToStaticMarkup(
        <HolderCommentTextarea value={draft} onChange={() => {}} aria-label="Комментарий" />,
      )
      expect(html).toContain(`data-draft="${draft}"`)
      expect(html).toContain(`<textarea aria-label="Комментарий">${draft}</textarea>`)
    },
  )
})
