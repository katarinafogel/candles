import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InkwellButton, InkwellField, InkwellInput } from '../Controls'

const render = (children: ReactNode) =>
  renderToStaticMarkup(<ChakraProvider value={defaultSystem}>{children}</ChakraProvider>)

describe('Inkwell controls', () => {
  it('associates the label and error with the editable field', () => {
    const html = render(
      <InkwellField label="Электронная почта" error="Введите почту">
        <InkwellInput name="email" type="email" required placeholder="name@example.com" />
      </InkwellField>,
    )
    const inputId = html.match(/<input[^>]+\bid="([^"]+)"/)?.[1]
    const errorTag = html.match(/<[^>]+data-part="error-text"[^>]*>/)?.[0]
    const errorId = errorTag?.match(/\bid="([^"]+)"/)?.[1]
    expect(inputId).toBeTruthy()
    expect(errorId).toBeTruthy()
    expect(html).toContain(`for="${inputId}"`)
    expect(html).toContain(`aria-describedby="${errorId}"`)
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('placeholder="name@example.com"')
    expect(html).not.toContain('value="name@example.com"')
  })

  it('keeps secondary and text actions from submitting a form by default', () => {
    const html = render(<InkwellButton tone="secondary">Google</InkwellButton>)
    expect(html).toContain('type="button"')
    expect(html).toContain('data-inkwell-tone="secondary"')
    expect(render(<InkwellButton tone="text" disabled>Войти</InkwellButton>)).toContain('disabled=""')
    expect(render(<InkwellButton tone="primary" type="submit">Войти</InkwellButton>)).toContain('type="submit"')
  })
})
