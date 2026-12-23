import { ChakraProvider } from '@chakra-ui/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { system } from '../../theme'
import { Field } from '../Field'

describe('shared form field', () => {
  it('associates a text label with any explicit control, including a picker trigger', () => {
    const html = renderToStaticMarkup(<ChakraProvider value={system}>
      <Field label="Причина" labelId="reason-label" controlId="reason" appearance="inkwell">
        <button type="button" id="reason">Выберите причину</button>
      </Field>
    </ChakraProvider>)
    expect(html).toMatch(/<label(?=[^>]*id="reason-label")(?=[^>]*for="reason")[^>]*>Причина<\/label>/)
    expect(html).toContain('data-field-appearance="inkwell"')
  })

  it('can label a control without adding another visible caption beneath a section heading', () => {
    const html = renderToStaticMarkup(<ChakraProvider value={system}>
      <Field label="Комментарий" labelHidden controlId="comment"><textarea id="comment" /></Field>
    </ChakraProvider>)
    expect(html).toMatch(/<label(?=[^>]*for="comment")(?=[^>]*app-form-field__label--hidden)[^>]*>Комментарий<\/label>/)
  })
})
