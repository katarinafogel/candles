import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HolderDetailReveal } from '../HolderDetailReveal'

describe('holder detail disclosure', () => {
  it('keeps collapsed content available for motion but hidden from assistive technology', () => {
    const html = renderToStaticMarkup(<HolderDetailReveal id="details" open={false}>Содержимое</HolderDetailReveal>)
    expect(html).toContain('id="details"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('inert=""')
    expect(html).not.toContain('data-open="true"')
    expect(html).toContain('Содержимое')
  })

  it('makes the expanded content readable and marks it open for the transition', () => {
    const html = renderToStaticMarkup(<HolderDetailReveal open>Содержимое</HolderDetailReveal>)
    expect(html).toContain('data-open="true"')
    expect(html).not.toContain('aria-hidden')
    expect(html).not.toContain('inert')
  })
})
