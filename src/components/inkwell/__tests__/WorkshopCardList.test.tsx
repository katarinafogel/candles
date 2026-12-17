import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WorkshopCardList } from '../WorkshopCardList'

describe('WorkshopCardList', () => {
  it('gives the results an independently focusable, named scroll region', () => {
    const html = renderToStaticMarkup(
      <WorkshopCardList label="Подсвечники" resetKey="stage=paint">
        <article>Карточка</article>
      </WorkshopCardList>,
    )
    expect(html).toContain('class="workshop-card-list"')
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-label="Подсвечники"')
    expect(html).toContain('tabindex="0"')
    expect(html).toContain('<article>Карточка</article>')
  })
})
