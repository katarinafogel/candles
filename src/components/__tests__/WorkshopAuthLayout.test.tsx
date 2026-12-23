import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WorkshopAuthLayout } from '../WorkshopAuthLayout'

describe('Workshop authorization layout', () => {
  it.each(['login', 'register'] as const)('keeps the %s form and a single privacy link distinct from the artwork', (mode) => {
    const title = mode === 'login' ? 'Вход' : 'Регистрация'
    const html = renderToStaticMarkup(
      <WorkshopAuthLayout mode={mode} title={title}>
        <form><input name="email" /></form>
      </WorkshopAuthLayout>,
    )
    expect(html).toContain(`data-mode="${mode}"`)
    expect(html).toContain(`<h1 id="workshop-auth-title" class="workshop-auth__title">${title}</h1>`)
    expect(html).toContain('aria-labelledby="workshop-auth-title"')
    expect(html).toMatch(/<img [^>]*alt=""/)
    expect(html).toContain('href="/privacy.html"')
    expect(html.match(/<footer/g)).toHaveLength(1)
  })
})
